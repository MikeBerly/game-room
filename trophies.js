/*
 * trophies.js — 🏆 Club trophies: a new challenge every week (Monday to Sunday) for everyone in the Game
 * Club, a leaderboard, and a trophy shelf. Played inside the games themselves: the games report scores
 * here with report(kid, game, value).
 *
 * Shared records (store.live):
 *   week-{monday's date}  { [playerId]: best value this week }   written only when a player beats their own
 *                                                                 best for the week (so: rarely)
 *   trophies              { done: { [week]: true }, shelf: { [playerId]: { [week]: 1 | 2 | 3 } } }
 *                         handed out by the first device to open Trophies after a week ends
 * Only read while the Trophies screen is open (and once in a while by a game, to report a score).
 */

import { TRACKS } from './roll-tracks.js';

const DAY = 864e5;
// Monday of the week a date falls in, as 'YYYY-MM-DD' (this device's own calendar)
export function weekOf(d = new Date()) {
  const m = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  m.setDate(m.getDate() - ((m.getDay() + 6) % 7));
  return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(m.getDate()).padStart(2, '0')}`;
}
const weekNumber = (wk) => Math.round(new Date(`${wk}T12:00:00`).getTime() / (7 * DAY));
const prevWeek = (wk, n = 1) => weekOf(new Date(new Date(`${wk}T12:00:00`).getTime() - n * 7 * DAY));

// The tracks a Roll Along challenge can be on (the first two worlds: everyone can reach them).
const ROLL_TRACKS = TRACKS.filter((t) => t.world <= 2);

/** This week's challenge (the same on every device). */
export function challenge(wk = weekOf()) {
  const n = weekNumber(wk);
  const list = [
    { game: 'hop', em: '🍎', name: 'Fruit Hop', goal: 'Run the farthest in Fruit Hop', unit: (v) => `${v} m`, high: true, href: 'game/fruithop' },
    (() => {
      const t = ROLL_TRACKS[Math.floor(n / 4) % ROLL_TRACKS.length];
      return { game: 'roll', track: t.id, em: '🟠', name: 'Roll Along', goal: `Fastest time on ${t.em} ${t.name} in Roll Along`, unit: (v) => `${Math.floor(v / 60)}:${(v % 60).toFixed(1).padStart(4, '0')}`, high: false, href: 'game/roll' };
    })(),
    { game: 'tower', em: '🧱', name: 'Build a tower', goal: 'Build the tallest tower (alone or together)', unit: (v) => `${v} blocks`, high: true, href: 'game/tower' },
    { game: 'peek', em: '🙈', name: 'Peekaboo pictures', goal: 'Get the most points in Peekaboo pictures', unit: (v) => `${v} points`, high: true, href: 'game/draw' },
  ];
  return { week: wk, ...list[((n % list.length) + list.length) % list.length] };
}
const better = (ch, a, b) => (b == null ? true : ch.high ? a > b : a < b);

export function trophyGames(k) {
  const { app, live, esc, say, chime, celebrate, device, listen, later, onCleanup, kidHref } = k;

  /** A game reports a score: saved for this week's challenge if it's the right game and a new best. */
  function report(kid, game, value, track) {
    if (!live || !kid || typeof value !== 'number') return;
    const ch = challenge();
    if (ch.game !== game || (ch.track && ch.track !== track)) return;
    const key = `weekBest.${ch.week}`;
    const mine = device.get(key) || {};
    if (!better(ch, value, mine[kid.id])) return;
    mine[kid.id] = value;
    device.set(key, mine);
    live.update(`week-${ch.week}`, { [kid.id]: value }).catch(() => {});
    setTimeout(() => {
      say(`That's your best for the weekly challenge!`);
    }, 2600);
  }

  // Hand out trophies for weeks that have ended (up to 4 back), once.
  function award(troph) {
    const now = weekOf();
    for (let i = 1; i <= 4; i++) {
      const wk = prevWeek(now, i);
      if (troph.done?.[wk]) continue;
      const stop = live.watch(
        `week-${wk}`,
        (rec) => {
          setTimeout(() => stop?.(), 0);
          const ch = challenge(wk);
          const rows = Object.entries(rec || {}).filter(([, v]) => typeof v === 'number').sort((a, b) => (ch.high ? b[1] - a[1] : a[1] - b[1]));
          if (!rows.length) return; // nobody played (or not loaded yet): look again next time
          const shelf = {};
          rows.slice(0, 3).forEach(([id], place) => (shelf[id] = { [wk]: place + 1 }));
          live.update('trophies', { done: { [wk]: true }, shelf }).catch(() => {});
        },
        () => {}
      );
    }
  }

  function screen(kid, shell) {
    const ch = challenge();
    const all = () => k.kids();
    const person = (id) => all().find((p) => p.id === id);
    app.innerHTML = shell(
      kid,
      '🏆 Club trophies',
      `<div class="tro-card">
        <div class="tro-em">${ch.em}</div>
        <div><small>This week's challenge</small><b>${esc(ch.goal)}</b><small class="tro-left"></small></div>
        <a class="btn go" href="${kidHref(kid, ch.href)}">▶️ Play</a>
      </div>
      <div class="tro-board"></div>
      <h2 class="fun-h">🏆 Trophy shelf</h2>
      <div class="tro-shelf"></div>
      <h2 class="fun-h">📅 Last weeks</h2>
      <div class="tro-past"></div>
      <p class="hint small-print">A new challenge every Monday. The top three each week get a trophy.</p>`
    );
    let week = {};
    let troph = {};
    let awarded = false;
    const left = () => {
      const end = new Date(`${ch.week}T00:00:00`);
      end.setDate(end.getDate() + 7);
      const days = Math.ceil((end - Date.now()) / DAY);
      return days <= 1 ? 'Last day!' : `${days} days left`;
    };
    function paint() {
      const l = app.querySelector('.tro-left');
      if (!l) return;
      l.textContent = left();
      const rows = Object.entries(week)
        .filter(([id, v]) => typeof v === 'number' && person(id))
        .sort((a, b) => (ch.high ? b[1] - a[1] : a[1] - b[1]));
      app.querySelector('.tro-board').innerHTML = rows.length
        ? rows.map(([id, v], i) => {
            const p = person(id);
            return `<div class="tro-row${id === kid.id ? ' me' : ''}" style="--kid:${p.color}"><span>${['🥇', '🥈', '🥉'][i] || `${i + 1}.`}</span><span>${esc(p.avatar)} ${esc(p.name)}</span><b>${esc(ch.unit(v))}</b></div>`;
          }).join('')
        : `<p class="dg-say">Nobody has played this week's challenge yet. Be the first!</p>`;
      const shelf = troph.shelf || {};
      app.querySelector('.tro-shelf').innerHTML = all()
        .map((p) => {
          const got = Object.values(shelf[p.id] || {});
          const n = (x) => got.filter((g) => g === x).length;
          return `<div class="tro-row" style="--kid:${p.color}"><span>${esc(p.avatar)}</span><span>${esc(p.name)}</span><b>${n(1) ? `🏆×${n(1)} ` : ''}${n(2) ? `🥈×${n(2)} ` : ''}${n(3) ? `🥉×${n(3)}` : ''}${got.length ? '' : '<small>No trophies yet</small>'}</b></div>`;
        })
        .join('');
      const weeks = [1, 2, 3, 4].map((i) => prevWeek(ch.week, i));
      app.querySelector('.tro-past').innerHTML = weeks
        .map((wk) => {
          const c = challenge(wk);
          const top = Object.entries(shelf).filter(([, w]) => w[wk]).sort((a, b) => a[1][wk] - b[1][wk]);
          return `<div class="tro-row"><span>${c.em}</span><span>${esc(c.name)}</span><b>${top.length ? top.map(([id, w]) => `${['🏆', '🥈', '🥉'][w[wk] - 1]} ${esc(person(id)?.avatar || '')}`).join(' ') : '<small>—</small>'}</b></div>`;
        })
        .join('');
    }
    onCleanup(live.watch(`week-${ch.week}`, (r) => ((week = r || {}), paint()), () => {}));
    onCleanup(
      live.watch(
        'trophies',
        (r) => {
          troph = r || {};
          if (!awarded) {
            awarded = true;
            award(troph);
          }
          paint();
        },
        () => {}
      )
    );
    paint();
    later(() => say(`This week's challenge: ${ch.goal.replace(/\p{Extended_Pictographic}️?/gu, '')}!`), 250);
    listen((e) => {
      if (e.target.closest('.tro-card .tro-em')) say(ch.goal.replace(/\p{Extended_Pictographic}️?/gu, ''));
    });
  }

  return { report, screen, challenge };
}
