/*
 * genius.js — 🧠 Worm Genius: worm puzzles for thinkers, in two kinds.
 *   both ways      (`both`) a worm can be pulled by its head or by its tail, so nobody can ever get stuck
 *   forward only   worms only go forward, so one can get in the way for good. Undo and Start over are always there, and three
 *                  times a puzzle a worm may be pulled backwards after all (a back-up).
 *
 *   Levels     groups, all open. Tangles (genius-ways.js) go both ways, and bring in lids, swirls and gates one at a time. Think
 *              Ahead is the gentle start of forward only. Then the hard ones (genius-levels.js): Hard, Harder with lids, Expert
 *              with tunnels, Genius with a gate and then everything together; Impossible? is what it says. Next picks the level
 *              (nextUp): quick solvers jump ahead, but never past the first level of a new idea; after a lot of help it goes
 *              back to one that was skipped, and so it does when a puzzle was given up twice.
 *   This week  two puzzles a day, one of each kind, the same for the whole family, easiest on Monday and hardest on Sunday
 *   Names      a puzzle in the shape of each letter of the players' names, of either kind
 *   Ours       puzzles made here (genius-maker.js; forward only), and the family's shelf of them
 *
 * A crown means solved in the fewest moves possible, without a hint or a back-up. There's no timer; how long each puzzle took is
 * only written down for the grown-ups' page.
 *
 * Saved (device, backed up by progress.js) as genius.{playerId}:
 *   { best: { [level]: fewest moves without help }, done: { [level]: 1 }, next: { id, at, v }, seen: { [idea]: 1 },
 *     made: { [id]: { name, code, par, hot, at, gone? } } }   hot: 0 to 6, how hard (genius-maker.js); v: 2 since there are Tangles
 * Only on this device: geniuslog.{playerId}, the last plays.
 * Shared (store.live): wormweek-{monday} { d0…d6 (forward only), e0…e6 (both ways): { [playerId]: moves } },
 *   wormshelf { [id]: { by, name, code, par, hot, at } }
 */
import { liveBoard, pictureOf, LOOKS } from './worms-board.js';
import { fromText, turned, problem } from './worms-rules.js';
import { GROUPS, DAYS, LETTERS } from './genius-levels.js';
import { EASIER, DAYS_BOTH, LETTERS_BOTH } from './genius-ways.js';
import { weekOf } from './week.js';
import { makerScreen, peppers, HOT } from './genius-maker.js';

/* ---------- the levels ---------- */
/** A short name for a puzzle, always the same for the same puzzle: moving levels around never loses anyone's crowns. */
export function idOf(code) {
  let h = 0x811c9dc5;
  for (const ch of code) h = Math.imul(h ^ ch.codePointAt(0), 0x01000193);
  return 'g' + (h >>> 0).toString(36);
}
const level = ([name, par, code], more) => ({ id: (more.both ? 'b' : '') + idOf(code), name, par, code, ...more });
/** What's special on a board, as in IDEAS. */
const specials = (lv) => [...(lv.holes.some((o) => o.lid) ? ['lid'] : []), ...(lv.tunnels.length ? ['tunnel'] : []), ...(lv.gate ? ['gate'] : [])];
// `idea`: the level that brings in something new. Every group has one at the start, and Tangles has more on the way.
export const PACKS = [...EASIER, ...GROUPS].map((g, i) => {
  const met = new Set();
  return {
    ...g,
    levels: g.levels.map((l, j) => {
      const news = g.both ? specials(fromText(l[2])).filter((x) => !met.has(x)) : [];
      news.forEach((x) => met.add(x));
      return level(l, { g: i, no: j + 1, look: g.look, both: !!g.both, idea: !j || news.length > 0, boss: j === g.levels.length - 1, tag: `${g.name} ${j + 1}` });
    }),
  };
});
export const PATH = PACKS.flatMap((g) => g.levels);

/**
 * Which level comes after level i. How it went: 'fast' (quick, no help), 'well' (no hint), 'helped' (a hint) or
 * 'stuck' (several). Gives the number of a level that isn't solved yet, or -1 when they all are.
 */
export function nextUp(path, i, how, done) {
  const open = (j) => !done[path[j].id];
  if (how === 'stuck') for (let j = i - 1; j >= Math.max(0, i - 6) && !path[j].both === !path[i].both; j--) if (open(j)) return j;
  const to = i + ({ fast: 4, well: 2 }[how] || 1);
  for (let j = i + 1; j < Math.min(to, path.length); j++) if (path[j].idea && open(j)) return j;
  for (let j = to; j < path.length; j++) if (open(j)) return j;
  // Past the end: back to the ones left out, hardest first for someone who's flying through.
  const left = path.flatMap((_, j) => (open(j) && j !== i ? [j] : []));
  return (how === 'fast' || how === 'well' ? left.at(-1) : left[0]) ?? -1;
}
export const howItWent = ({ hints, resets, secs, backs = 0 }, par) => (hints > 2 ? 'stuck' : hints || backs ? 'helped' : !resets && secs <= 10 + par * 5 ? 'fast' : 'well');

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const weekNo = (wk) => Math.round(new Date(`${wk}T12:00:00`).getTime() / (7 * 864e5));
const FIRST_WEEK = weekNo('2026-12-28');
/** The puzzle for a day (0 = Monday) of a week, of either kind. When they've all been used they come round again, turned or mirrored. */
export function dayLevel(wk, d, both = false) {
  const n = weekNo(wk) - FIRST_WEEK, list = (both ? DAYS_BOTH : DAYS)[d], many = list.length, [name, par, code] = list[((n % many) + many) % many];
  const how = ((Math.floor(n / many) % 8) + 8) % 8;
  return { id: `${both ? 'wb' : 'w'}${wk}-${d}`, name, par, code, board: how ? turned(fromText(code), how) : null, look: both ? 'mint' : 'sky', both, day: d, week: wk, tag: DAY_NAMES[d] };
}
/** The letters of a name that have a puzzle, for a repeated letter a different one each time. */
export function nameLevels(name, both = false) {
  const count = {}, from = both ? LETTERS_BOTH : LETTERS;
  return [...String(name || '').normalize('NFD').toUpperCase()].filter((ch) => from[ch]).slice(0, 9).map((ch) => {
    const n = (count[ch] = (count[ch] ?? -1) + 1);
    return level([ch, ...from[ch][n % from[ch].length]], { look: both ? 'violet' : 'rose', both, tag: `Letter ${ch}` });
  });
}
/** Where Play goes: on from the last one. Whoever left off before there were Tangles, and hadn't got far, starts with those. */
export function goOn(path, { next, done }) {
  const at = path.find((lv) => lv.id === next?.id && !done[lv.id]), first = path.find((lv) => !done[lv.id]);
  if (at && (next.v || path.filter((lv) => done[lv.id]).length >= 8)) return at;
  return first || path.at(-1);
}

const IDEAS = {
  both: ['🧶', 'Pull a worm by its head or by its tail. Move them out of the way until everybody is home!'],
  ahead: ['👀', 'These worms only go forward, so look ahead! Three times you can pull one back.'],
  lid: ['🔐', 'New! A lid opens when that many worms are home.'],
  tunnel: ['🌀', 'New! Go in one swirl, and come out of the other.'],
  gate: ['🚧', 'New! The gate is only open while a worm lies on the yellow button.'],
};
const ideasIn = (lv, both) => [both ? 'both' : 'ahead', ...specials(lv)];
const BACKS = 3;
const KINDS = [['🧶', 'Both ways'], ['👀', 'Forward only']], kindOf = (lv) => KINDS[lv.both ? 0 : 1][1].toLowerCase();
const WELL = ['You did it!', 'Clever!', 'Brilliant!', 'Super thinking!', 'What a puzzler!'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const LOG = 80;

export function geniusGame(k) {
  const { app, esc, say, celebrate, device, live, kidById, kids, onCleanup, soloShell } = k;
  const TITLE = '🧠 Worm Genius';

  return function genius(kid) {
    const KEY = `genius.${kid.id}`, LOGKEY = `geniuslog.${kid.id}`;
    const saved = () => ({ best: {}, done: {}, seen: {}, made: {}, ...(device.get(KEY) || {}) });
    const save = (fields) => device.set(KEY, { ...saved(), ...fields });
    let week = '', today = 0, stopWeek = null; // which day it is: see newDay
    let board = null, leaving = null, tab = null, family = {}, shelf = {}, timers = [], forward = false; // forward: which kind the names are
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    function stop() {
      leaving?.();
      board?.stop();
      board = leaving = null;
      timers.forEach(clearTimeout);
      timers = [];
    }
    onCleanup(stop);
    const screen = (body, cls = '') => {
      stop();
      app.innerHTML = soloShell(kid, TITLE, body);
      const main = app.querySelector('main');
      if (cls) main.classList.add(...cls.split(' '));
      scrollTo(0, 0);
      return main;
    };
    const solved = (lv, s = saved()) => !!s.done[lv.id];
    const crowned = (lv, s = saved()) => s.best[lv.id] != null && s.best[lv.id] <= lv.par;
    const boardOf = (lv) => lv.board || fromText(lv.code);

    /* ---------- where to go ---------- */
    const suggested = (s = saved()) => goOn(PATH, s);
    const days = (both) => DAY_NAMES.map((_, d) => dayLevel(week, d, both));
    // Today's: both ways first, and then the one that only goes forward. After a day's puzzle comes the other one of that day.
    const todays = (s = saved()) => [dayLevel(week, today, true), dayLevel(week, today)].sort((a, b) => solved(a, s) - solved(b, s))[0];
    const weekList = () => Array.from({ length: today + 1 }, (_, i) => [dayLevel(week, today - i, true), dayLevel(week, today - i)]).flat();
    // Everyone's name in puzzles, this player's own first.
    const names = () => [kid, ...kids().filter((p) => p.id !== kid.id)].map((p) => ({ p, levels: nameLevels(p.name, !forward) })).filter((x) => x.levels.length).slice(0, 8);
    const face = (id) => esc(kidById(id)?.avatar || '🙂');
    const mine = (s = saved()) => Object.entries(s.made).filter(([, m]) => m && !m.gone).sort((a, b) => b[1].at - a[1].at).map(([id, m]) => ({ ...level([m.name, m.par, m.code], { look: 'mint', tag: 'My puzzle', hot: m.hot }), made: id }));
    const theirs = () =>
      Object.entries(shelf)
        .filter(([id, m]) => m?.code && !saved().made[id] && fine(m.code))
        .sort((a, b) => (b[1].at || 0) - (a[1].at || 0))
        .slice(0, 40)
        .map(([, m]) => level([String(m.name || 'Puzzle').slice(0, 30), +m.par || 1, m.code], { look: 'mint', by: m.by, hot: m.hot, tag: `By ${kidById(m.by)?.name || 'a friend'}` }));
    // Shared puzzles come from other devices: only ones that make sense are shown.
    const checked = new Map();
    function fine(code) {
      if (!checked.has(code)) {
        let ok = false;
        try {
          ok = typeof code === 'string' && code.length < 400 && !problem(fromText(code));
        } catch {}
        checked.set(code, ok);
      }
      return checked.get(code);
    }

    /* ---------- the menu ---------- */
    let shown = new Map(); // what each button on the menu opens
    const hot = (lv) => (HOT[lv.hot] ? peppers(lv.hot) : '');
    const mark = (lv, s) => (crowned(lv, s) ? '👑' : solved(lv, s) ? '⭐' : '');
    function thumb(lv, s, { label = lv.no, list, under = '', cls = '' } = {}) {
      shown.set(lv.id, { lv, list });
      return `<button class="wg-lv ${cls}${solved(lv, s) ? ' done' : ''}" data-lv="${lv.id}" aria-label="${esc(`${lv.tag}: ${lv.name}${crowned(lv, s) ? ', crown' : solved(lv, s) ? ', solved' : ''}`)}"><span class="wg-lv-pic">${pictureOf(boardOf(lv), LOOKS[lv.look])}</span><span class="wg-lv-no">${label}<i>${mark(lv, s)}</i></span>${under}</button>`;
    }
    const tabs = (s) => [
      ...PACKS.map((g, i) => ({ id: `g${i}`, em: g.em, name: g.name, more: `${g.levels.filter((lv) => solved(lv, s)).length}/${g.levels.length}` })),
      { id: 'week', em: '📅', name: 'This week' },
      ...(names().length ? [{ id: 'names', em: '🔤', name: 'Names' }] : []),
      { id: 'ours', em: '✏️', name: 'Our puzzles' },
    ];
    // An iPad left open overnight should have the new day's puzzle in the morning.
    function newDay() {
      const wk = weekOf(), day = (new Date().getDay() + 6) % 7;
      if (wk === week && day === today) return false;
      today = day;
      if (wk !== week) {
        week = wk;
        family = {};
        stopWeek?.();
        stopWeek = live?.watch(`wormweek-${wk}`, (r) => ((family = r || {}), tab === 'week' && refresh()), () => {});
      }
      return true;
    }
    function home(open = tab) {
      stop(); // first, as it may change what's next
      newDay();
      const s = saved(), go = suggested(s), day = todays(s), all = PATH.every((lv) => solved(lv, s));
      tab = open || `g${go.g}`;
      shown = new Map();
      const list = tabs(s);
      if (!list.some((t) => t.id === tab)) tab = `g${go.g}`;
      screen(
        `<div class="wg-top">
          <button class="wg-go play" data-go="${go.id}"><span class="wg-go-pic">${pictureOf(boardOf(go), LOOKS[go.look])}</span><span><b>▶️ Play</b><small>${esc(all ? 'You solved them all!' : `${go.tag} · ${go.name}`)}</small></span></button>
          <button class="wg-go today" data-today><span class="wg-go-pic">${pictureOf(boardOf(day), LOOKS[day.look])}</span><span><b>📅 Today’s puzzle</b><small>${solved(day, s) ? `${mark(day, s)} Solved in ${s.best[day.id] ?? '…'} moves` : `${day.tag} · ${kindOf(day)}`}</small></span></button>
        </div>
        <div class="wg-tabs" role="tablist">${list.map((t) => `<button role="tab" class="wg-tab" data-tab="${t.id}" aria-selected="${t.id === tab}"><span>${t.em}</span><b>${t.name}</b>${t.more ? `<small>${t.more}</small>` : ''}</button>`).join('')}</div>
        <div data-panel>${panel(s)}</div>
        <button class="wg-adults" data-adults>📈 For grown-ups</button>`,
        'wg-main'
      ).onclick = pressed;
    }
    function panel(s = saved()) {
      if (tab[0] === 'g') {
        const g = PACKS[+tab[1]], go = suggested(s);
        return `<p class="wg-about">${g.about}</p><div class="wg-grid">${g.levels.map((lv) => thumb(lv, s, { label: lv.boss ? `🐉 ${lv.no}` : lv.no, cls: lv.id === go.id ? 'next' : '' })).join('')}</div>`;
      }
      if (tab === 'week') {
        const order = weekList();
        const row = (both) => {
          const [em, name] = KINDS[both ? 0 : 1];
          return `<h2 class="wg-kind">${em} ${name}</h2><div class="wg-grid days">${days(both)
            .map((lv, d) =>
              d > today
                ? `<div class="wg-lv later" aria-label="${lv.tag}: not yet"><span class="wg-lv-pic">🔒</span><span class="wg-lv-no">${lv.tag.slice(0, 3)}</span></div>`
                : thumb(lv, s, { label: lv.tag.slice(0, 3), list: order, cls: d === today ? 'next' : '', under: `<span class="wg-family">${results(lv).map(([id, n]) => `<span>${face(id)}${n}${n <= lv.par ? '👑' : ''}</span>`).join('')}</span>` })
            )
            .join('')}</div>`;
        };
        return `<p class="wg-about">Two new puzzles every day, a bit harder each day until Sunday. Everyone gets the same ones: who needs the fewest moves?</p>${row(true)}${row(false)}`;
      }
      if (tab === 'names')
        return `<div class="wg-switch" role="group" aria-label="Which kind">${KINDS.map(([em, name], i) => `<button data-kind="${i}" aria-pressed="${forward === !!i}">${em} ${name}</button>`).join('')}</div>${names()
          .map(({ p, levels }) => `<section class="wg-name"><h2><span>${esc(p.avatar || '🙂')}</span> ${esc(p.name)}${levels.every((lv) => solved(lv, s)) ? ' 🏆' : ''}</h2><div class="wg-grid letters">${levels.map((lv) => thumb(lv, s, { label: lv.name, list: levels })).join('')}</div></section>`)
          .join('')}`;
      const my = mine(s), their = theirs();
      return `<p class="wg-about">Build your own puzzle, see how hard it is, then share it.</p><div class="wg-grid"><button class="wg-lv new" data-make><span class="wg-lv-pic">✏️</span><span class="wg-lv-no">New puzzle</span></button>${my
        .map((lv) => thumb(lv, s, { label: esc(lv.name), list: my, cls: 'named', under: `<span class="wg-under">${shelf[lv.made] ? '🎁 ' : ''}${lv.par} moves<br>${hot(lv)}</span>` }))
        .join('')}</div>${
        their.length ? `<h2 class="fun-h">🎁 From the family</h2><div class="wg-grid">${their.map((lv) => thumb(lv, s, { label: esc(lv.name), list: their, cls: 'named', under: `<span class="wg-under">${face(lv.by)} ${esc(kidById(lv.by)?.name || '')} · ${lv.par} moves<br>${hot(lv)}</span>` })).join('')}</div>` : ''
      }`;
    }
    // A day's results for the family, fewest first.
    const dayKey = (lv) => `${lv.both ? 'e' : 'd'}${lv.day}`;
    const results = (lv) => {
      const all = { ...(family[dayKey(lv)] || {}) }, own = saved().best[lv.id];
      if (own != null) all[kid.id] = own;
      return Object.entries(all).filter(([id, n]) => n > 0 && kidById(id)).sort((a, b) => a[1] - b[1]).slice(0, 6);
    };
    const refresh = () => {
      const at = app.querySelector('.wg-main [data-panel]');
      if (at) at.innerHTML = panel();
    };
    function pressed(e) {
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.tab) {
        tab = d.tab;
        app.querySelectorAll('.wg-tab').forEach((t) => t.setAttribute('aria-selected', t.dataset.tab === tab));
        refresh();
        say(tabs(saved()).find((t) => t.id === tab).name);
      } else if ('today' in d) {
        tab = 'week';
        play(todays(), weekList());
      } else if (d.kind) {
        forward = d.kind === '1';
        refresh();
        say(KINDS[d.kind][1]);
      } else if (d.go) play(PATH.find((lv) => lv.id === d.go));
      else if (d.lv) {
        const { lv, list } = shown.get(d.lv) || {};
        if (lv?.made) return own(lv, list);
        if (lv) play(lv, list);
      } else if ('make' in d) maker();
      else if ('adults' in d) adults();
    }

    /* ---------- playing ---------- */
    function play(lv, list = null) {
      const s0 = saved(), b = boardOf(lv), news = ideasIn(b, lv.both).filter((x) => !s0.seen[x]), kind = KINDS[lv.both ? 0 : 1];
      const main = screen(
        `<div class="wg-play">
          <div class="wm-board" data-board></div>
          <aside class="wg-side">
            <div class="wg-title"><b>${esc(lv.tag)}</b><span>${lv.boss ? '🐉 ' : ''}${esc(lv.name)}</span><small class="wg-way">${kind[0]} ${kind[1]}</small></div>
            <div class="wg-count"><span><b data-moves>0</b>moves</span><span><b>${lv.par}</b>fewest</span><span ${s0.best[lv.id] == null ? 'hidden' : ''}><b>${s0.best[lv.id] ?? ''}${crowned(lv, s0) ? '👑' : ''}</b>my best</span></div>
            <p class="wg-note" data-note role="status"></p>
            <div class="wg-btns">
              <button class="btn big" data-undo disabled>↩️ Undo</button>
              ${lv.both ? '' : '<button class="btn ghost wg-back" data-backup aria-pressed="false">⏪ Back up<i></i></button>'}
              <button class="btn ghost" data-restart>🔄 Start over</button>
              <button class="btn ghost" data-hint>💡 Hint</button>
              <button class="btn ghost" data-levels>🔢 Levels</button>
            </div>
          </aside>
        </div>`,
        'wg-main playing'
      );
      const $ = (q) => main.querySelector(q), undo = $('[data-undo]'), hint = $('[data-hint]'), backup = $('[data-backup]');
      const note = (em, text) => ($('[data-note]').innerHTML = text ? `<span>${em}</span>${esc(text)}` : '');
      if (news.length) {
        save({ seen: { ...s0.seen, ...Object.fromEntries(news.map((x) => [x, 1])) } });
        note(...IDEAS[news.at(-1)]);
        say(news.map((x) => IDEAS[x][1]).join(' '));
      } else say(lv.boss ? `Boss puzzle! ${lv.name}!` : lv.day != null ? `${lv.tag}’s puzzle!` : `${lv.name}!`);
      let lastMoves = 0, over = false;
      const started = Date.now();
      board = liveBoard(k, $('[data-board]'), b, {
        look: LOOKS[lv.look],
        twoWay: !!lv.both,
        backs: lv.both ? 0 : BACKS,
        demo: news.includes(lv.both ? 'both' : 'ahead') && !Object.keys(s0.done).length,
        change({ moves, canUndo, backs, backing }) {
          $('[data-moves]').textContent = moves;
          undo.disabled = !canUndo;
          if (backup) {
            backup.disabled = !backs && !backing;
            backup.setAttribute('aria-pressed', backing);
            backup.lastElementChild.innerHTML = Array.from({ length: BACKS }, (_, i) => `<u class="${i < backs ? 'on' : ''}"></u>`).join('');
          }
          if (moves !== lastMoves) {
            lastMoves = moves;
            for (const b of [undo, hint, backup]) b?.classList.remove('wg-pulse');
            hint.textContent = '💡 Hint';
            hint.disabled = false;
            if (moves) note('', '');
          }
        },
        home(i, many, lids) {
          if (lids) say('A lid opened!');
        },
        stuck(yes) {
          for (const b of [hint, backup]) b?.classList.toggle('wg-pulse', yes);
          if (!yes) return;
          hint.textContent = '↩️ Take me back';
          const can = backup && !backup.disabled;
          note('🤔', can ? 'There’s no way from here. Back up a worm, or I can take you back!' : 'There’s no way from here. I can take you back to where it still works!');
          say(can ? 'There’s no way from here. Back up a worm, or I can take you back!' : 'There’s no way from here. I can take you back!');
        },
        win: (stats) => ((over = true), finish(lv, stats)),
        done: (stats) => wellDone(main, lv, list, stats),
      });
      const mineNow = board;
      leaving = () => {
        const st = mineNow.stats();
        if (!over && (st.moves || st.hints || st.resets || Date.now() - started > 20000)) gaveUp(lv, st);
      };
      main.onclick = (e) => {
        const d = e.target.closest('button')?.dataset;
        if (!d || !board) return;
        if ('undo' in d) board.undo();
        else if ('backup' in d) {
          if (board.backUp()) note('⏪', 'Now pull a worm backwards!'), say('Now pull a worm backwards!');
          else note('', '');
        }
        else if ('restart' in d) board.restart();
        else if ('levels' in d) home();
        else if ('hint' in d) {
          hint.disabled = true;
          note('🤔', 'Let me think…');
          const wake = setTimeout(() => (hint.disabled = false), 5000);
          const asked = board.hint((what, more) => {
            clearTimeout(wake);
            hint.disabled = false;
            hint.textContent = { who: '💡 Move it where?', where: '💡 Show me', stuck: '↩️ Take me back' }[what] || '💡 Hint';
            note(...({ who: ['💡', `Try the ${more} worm.`], where: ['👉', 'Follow the dots.'], done: ['', ''], stuck: ['🙈', 'No way from here! I can take you back to where it still works.'], back: ['↩️', 'It still works from here.'], lost: ['🤯', 'What a tangle! Try Undo or Start over.'] }[what] || ['', '']));
            if (what === 'stuck') say('No way from here! Shall I take you back to where it still works?');
            if (what === 'back') say('It still works from here!');
          });
          if (asked === false) (hint.disabled = false), note('', ''), clearTimeout(wake);
        }
      };
    }
    function log(lv, { moves, secs, hints, undos, resets, backs }, ok) {
      device.set(LOGKEY, [{ t: Date.now(), tag: lv.day != null || /^Letter/.test(lv.tag) ? `${lv.tag} (${kindOf(lv)})` : lv.tag, name: lv.name, par: lv.par, moves, secs, hints, undos, resets, ...(backs ? { backs } : {}), ok }, ...(device.get(LOGKEY) || [])].slice(0, LOG));
    }
    // Written down at once, so leaving during the party loses nothing.
    /** Left without solving it. The second time they'd really tried, Play offers another one: an easier one if there is one. */
    function gaveUp(lv, stats) {
      log(lv, stats, false);
      const s = saved(), i = PATH.findIndex((x) => x.id === lv.id);
      if (i < 0 || solved(lv, s) || suggested(s).id !== lv.id) return;
      const tried = (device.get(LOGKEY) || []).filter((x) => !x.ok && x.tag === lv.tag && x.name === lv.name && (x.secs >= 45 || x.resets));
      const to = tried.length > 1 && (stats.secs >= 45 || stats.resets) ? nextUp(PATH, i, 'stuck', s.done) : -1;
      if (to >= 0) save({ next: { id: PATH[to].id, at: Date.now(), v: 2 } });
    }
    function finish(lv, stats) {
      const s = saved(), was = s.best[lv.id], best = stats.hints || stats.backs ? was : Math.min(was ?? Infinity, stats.moves);
      const done = { ...s.done, [lv.id]: 1 };
      let next = s.next;
      if (lv.g != null) {
        const to = nextUp(PATH, PATH.indexOf(PATH.find((x) => x.id === lv.id)), howItWent(stats, lv.par), done);
        next = to < 0 ? null : { id: PATH[to].id, at: Date.now(), v: 2 };
      }
      save({ done, ...(best != null ? { best: { ...s.best, [lv.id]: best } } : {}), ...(next ? { next } : {}) });
      log(lv, stats, true);
      if (lv.day != null && best != null && best !== was) live?.update(`wormweek-${lv.week}`, { [dayKey(lv)]: { [kid.id]: best } }).catch(() => {});
      k.won?.();
    }
    function wellDone(main, lv, list, { moves, hints, backs }) {
      const s = saved(), crown = !hints && !backs && moves <= lv.par;
      let next = null, jump = 0;
      if (lv.g != null) {
        next = suggested(s);
        if (solved(next, s)) next = null;
        else jump = PATH.indexOf(next) - PATH.findIndex((x) => x.id === lv.id);
      } else if (list) next = [...list.slice(list.findIndex((x) => x.id === lv.id) + 1), ...list].find((x) => !solved(x, s)) || null;
      const others = lv.day != null ? results(lv).filter(([id]) => id !== kid.id) : [];
      const newIdea = lv.g != null && next?.idea && !solved(next, s) && next.g > lv.g;
      const line = crown ? `${moves} moves: the fewest possible!` : hints ? `Solved in ${moves} moves, with a little help.` : backs ? `Solved with ${backs} back-up${backs > 1 ? 's' : ''}. Can you do it without?` : `${moves} moves. The fewest is ${lv.par}.`;
      const box = document.createElement('div');
      box.className = 'wg-win';
      box.innerHTML = `<div class="wg-card" role="dialog" aria-label="Solved">
        <div class="wg-prize">${crown ? '👑' : hints ? '✅' : '⭐'}</div>
        <h2>${crown ? 'Worm genius!' : 'Solved!'}</h2>
        <p>${line}</p>
        ${others.length ? `<p class="wg-family">${others.map(([id, n]) => `<span>${face(id)} ${n}${n <= lv.par ? '👑' : ''}</span>`).join('')}</p>` : ''}
        ${next ? `<button class="btn go big" data-next>▶️ ${newIdea ? `On to ${PACKS[next.g].name}!` : jump > 2 ? 'Skip ahead!' : 'Next puzzle'}</button><small>${esc(`${next.tag} · ${next.day != null ? kindOf(next) : next.name}`)}</small>` : ''}
        <div class="row">${crown ? '' : '<button class="btn ghost" data-again>👑 Try for the crown</button>'}<button class="btn ghost" data-levels>🔢 Levels</button></div>
      </div>`;
      main.querySelector('.wg-play')?.append(box);
      celebrate(crown ? '👑' : '⭐', crown ? 26 : 14);
      say(crown ? 'The fewest moves possible! You are a worm genius!' : `${pick(WELL)}${jump > 2 ? ' That was quick! Let’s skip to a harder one.' : ''}`);
      box.onclick = (e) => {
        const d = e.target.closest('button')?.dataset;
        if (!d) return;
        e.stopPropagation();
        if ('next' in d) play(next, lv.g != null ? null : list);
        else if ('again' in d) play(lv, list);
        else home();
      };
    }

    /* ---------- puzzles made here ---------- */
    // One of your own: play it, change it, share it or throw it away.
    function own(lv, list) {
      const main = screen(
        `<div class="wg-own"><div class="wg-own-pic">${pictureOf(boardOf(lv), LOOKS.mint)}</div><div class="wg-own-side"><h2>${esc(lv.name)}</h2><p>${HOT[lv.hot] ? `${hot(lv)} ${HOT[lv.hot]}<br>` : ''}Fewest moves: ${lv.par}</p>
        <button class="btn go big" data-play>▶️ Play</button><button class="btn ghost" data-edit>✏️ Change it</button>
        ${live ? (shelf[lv.made] ? '<button class="btn ghost" data-unshare>🎁 Shared! Take it back</button>' : '<button class="btn" data-share>🎁 Share with the family</button>') : ''}
        <button class="btn ghost" data-bin>🗑️ Throw away</button><button class="btn ghost" data-back>🔢 Levels</button></div></div>`,
        'wg-main'
      );
      main.onclick = (e) => {
        const b = e.target.closest('button'), d = b?.dataset;
        if (!d) return;
        if ('play' in d) play(lv, list);
        else if ('edit' in d) maker(lv);
        else if ('back' in d) home('ours');
        else if ('share' in d) {
          const rec = { by: kid.id, name: lv.name, code: lv.code, par: lv.par, ...(lv.hot != null ? { hot: lv.hot } : {}), at: Date.now() };
          shelf = { ...shelf, [lv.made]: rec };
          live.update('wormshelf', { [lv.made]: rec }).catch(() => {
            shelf = { ...shelf, [lv.made]: null };
            say('Oh no, sharing isn’t working right now.');
            if (main.isConnected || app.querySelector('[data-unshare]')) own(lv, list);
          });
          celebrate('🎁', 14);
          say(`${lv.name} is on the shelf for everyone!`);
          own(lv, list);
        } else if ('unshare' in d) {
          live.update('wormshelf', { [lv.made]: null }).catch(() => {});
          shelf = { ...shelf, [lv.made]: null };
          own(lv, list);
        } else if ('bin' in d) {
          if (!d.bin) {
            d.bin = '1';
            b.textContent = '🗑️ Sure?';
            return say('Throw this puzzle away? Tap again if you are sure.');
          }
          save({ made: { ...saved().made, [lv.made]: { gone: true, at: Date.now() } } });
          if (shelf[lv.made]) live?.update('wormshelf', { [lv.made]: null }).catch(() => {});
          home('ours');
        }
      };
    }
    function maker(lv = null) {
      const main = screen('', 'wg-main playing');
      const close = makerScreen(k, main, {
        lv,
        done(made) {
          if (!made) return lv ? own(lv) : home('ours');
          const id = lv?.made || 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
          save({ made: { ...saved().made, [id]: { ...made, at: Date.now() } } });
          if (shelf[id]) live?.update('wormshelf', { [id]: { ...shelf[id], ...made } }).catch(() => {});
          own(mine().find((x) => x.made === id));
        },
      });
      leaving = close;
    }

    /* ---------- for grown-ups: how it's going ---------- */
    function adults() {
      const s = saved(), list = device.get(LOGKEY) || [], wins = list.filter((x) => x.ok).slice(0, 10);
      const time = (n) => (n < 60 ? `${n} s` : `${Math.floor(n / 60)} min${n % 60 ? ` ${n % 60} s` : ''}`);
      const when = (t) => {
        const d = new Date(t), now = new Date(), clock = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        return d.toDateString() === now.toDateString() ? clock : `${d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}, ${clock}`;
      };
      const mid = [...wins].sort((a, b) => a.secs - b.secs)[Math.floor(wins.length / 2)];
      const main = screen(
        `<h2 class="fun-h">📈 How it’s going for ${esc(kid.name)}</h2>
        <p class="wg-about">${PATH.filter((lv) => solved(lv, s)).length} of ${PATH.length} levels solved, ${PATH.filter((lv) => crowned(lv, s)).length} of them in the fewest moves. ${mid ? `Of the last ${wins.length} solved, a typical one took ${time(mid.secs)}, and ${wins.filter((x) => x.hints).length} needed a hint.` : 'Nothing played on this device yet.'}</p>
        <p class="wg-about">Mostly under a minute and no hints: the levels are too easy. Several left unsolved in a row: too hard. A screenshot of this page is all that’s needed to adjust them.</p>
        ${list.length ? `<div class="wg-table"><table><thead><tr><th>When</th><th>Puzzle</th><th>Time</th><th>Moves (fewest)</th><th>Hints</th><th>Back-ups</th><th>Undos</th><th>Start overs</th></tr></thead><tbody>${list
          .slice(0, 40)
          .map((x) => `<tr class="${x.ok ? '' : 'left'}"><td>${when(x.t)}</td><td>${esc(x.tag)} · ${esc(x.name)}</td><td>${time(x.secs)}${x.ok ? '' : ', left'}</td><td>${x.moves} (${x.par})${x.ok && !x.hints && !x.backs && x.moves <= x.par ? ' 👑' : ''}</td><td>${x.hints || ''}</td><td>${x.backs || ''}</td><td>${x.undos || ''}</td><td>${x.resets || ''}</td></tr>`)
          .join('')}</tbody></table></div>` : ''}
        <div class="row"><button class="btn" data-back>🔢 Back to the levels</button></div>`,
        'wg-main'
      );
      main.onclick = (e) => e.target.closest('[data-back]') && home();
    }

    const stopShelf = live?.watch('wormshelf', (r) => ((shelf = r || {}), tab === 'ours' && refresh()), () => {});
    const awake = () => !document.hidden && app.querySelector('.wg-tabs') && newDay() && home();
    document.addEventListener('visibilitychange', awake);
    onCleanup(() => (stopWeek?.(), stopShelf?.(), document.removeEventListener('visibilitychange', awake)));
    home();
    later(() => app.querySelector('.wg-tabs') && say(Object.keys(saved().done).length ? 'Worm Genius!' : 'Worm Genius! Puzzles that make you think. Tap play!'), 0);
  };
}
