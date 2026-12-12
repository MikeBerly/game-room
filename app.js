/*
 * app.js — the Game Room: pick who's playing, then play.
 *
 * Routes:
 *   #/                    Who's playing? (the players)
 *   #/p/{id}/play         that player's games (games.js draws every screen under #/p/…)
 *   #/settings            grown-ups: players, sound, syncing
 *
 * Players are their own list (the shared record "players"), separate from the Sticker Board's kids.
 * The first time, the list starts from the Sticker Board's kids, keeping their ids, so the progress they
 * already have in the games (Roll Along medals, Fruit Hop coins, fish tanks…) stays theirs.
 * All saving goes through store.js.
 */
import store, { device } from './store.js';
import { createGames, speechOn, setSpeech } from './games.js';

const app = document.getElementById('app');
const modalRoot = document.getElementById('modal');
const toastEl = document.getElementById('toast');

const COLORS = ['#ec4899', '#3b82f6', '#22c55e', '#f59e0b', '#8b5cf6', '#ef4444', '#14b8a6', '#f97316'];
const AVATARS = ['🦄', '🦖', '🐱', '🐶', '🦊', '🐼', '🐸', '🐵', '🦁', '🐯', '🐰', '🐧', '🦋', '🐙', '🚀', '⚽', '🌈', '⭐', '👑', '🤖'];
const SOUND_KEY = 'gameRoom.sound';

let players = []; // [{ id, name, avatar, color, sticker, fish, order }]
let heard = false; // the player list has loaded

/* ---------- helpers ---------- */
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const playerById = (id) => players.find((p) => p.id === id);
const playerHref = (p, sub = '') => `#/p/${encodeURIComponent(p.id)}${sub ? '/' + sub : ''}`;
const soundOn = () => device.get(SOUND_KEY) !== false;

function toast(msg) {
  toastEl.innerHTML = `<span>${esc(msg)}</span>`;
  toastEl.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => toastEl.classList.remove('show'), 3500);
}

function celebrate(emoji, count = 18) {
  const layer = document.createElement('div');
  layer.className = 'confetti';
  for (let i = 0; i < count; i++) {
    const s = document.createElement('span');
    s.textContent = i % 4 === 0 ? '🎉' : emoji;
    s.style.left = Math.random() * 96 + 'vw';
    s.style.fontSize = 28 + Math.random() * 30 + 'px';
    s.style.animationDelay = Math.random() * 0.5 + 's';
    s.style.animationDuration = 1.3 + Math.random() * 0.9 + 's';
    s.style.setProperty('--spin', Math.random() * 720 - 360 + 'deg');
    layer.append(s);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 3000);
}

let audioCtx;
function getAudio() {
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch {
    audioCtx = null;
  }
  return audioCtx;
}
document.addEventListener('pointerdown', getAudio, { passive: true }); // iPad only allows sound after a tap

function chime(notes = [523.25, 659.25, 783.99, 1046.5]) {
  if (!soundOn()) return;
  const ctx = getAudio();
  if (!ctx) return;
  const t0 = ctx.currentTime + 0.02;
  notes.forEach((f, i) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const t = t0 + i * 0.09;
    o.type = 'triangle';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + 0.4);
  });
}

/* ---------- dialogs ---------- */
function openModal(html) {
  modalRoot.innerHTML = `<div class="backdrop"><div class="sheet" role="dialog" aria-modal="true">${html}</div></div>`;
  modalRoot.hidden = false;
  return modalRoot.querySelector('.sheet');
}
function closeModal() {
  modalRoot.hidden = true;
  modalRoot.innerHTML = '';
}
function confirmDialog(title, body, okLabel = 'OK', danger = false) {
  return new Promise((resolve) => {
    const s = openModal(`
      <h2>${esc(title)}</h2>
      <p>${esc(body)}</p>
      <div class="row end">
        <button class="btn ghost" data-k="no">Cancel</button>
        <button class="btn ${danger ? 'danger' : 'go'}" data-k="yes">${esc(okLabel)}</button>
      </div>`);
    s.addEventListener('click', (e) => {
      const k = e.target.closest('[data-k]')?.dataset.k;
      if (!k) return;
      closeModal();
      resolve(k === 'yes');
    });
  });
}
// Settings are for grown-ups: a sum kids can't do yet (asked again after 10 minutes away).
let grownUpUntil = 0;
function grownUpCheck() {
  if (Date.now() < grownUpUntil) return Promise.resolve(true);
  return new Promise((resolve) => {
    const a = 6 + Math.floor(Math.random() * 4);
    const b = 6 + Math.floor(Math.random() * 4);
    const s = openModal(`
      <form class="gate">
        <h2>Grown-up check</h2>
        <p>What is ${a} × ${b}?</p>
        <input class="field wide" inputmode="numeric" autocomplete="off" required>
        <p class="err" hidden>Not quite.</p>
        <div class="row end">
          <button type="button" class="btn ghost" data-k="no">Cancel</button>
          <button class="btn">Continue</button>
        </div>
      </form>`);
    const input = s.querySelector('input');
    setTimeout(() => input.focus(), 50);
    s.querySelector('[data-k=no]').onclick = () => {
      closeModal();
      resolve(false);
    };
    s.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      if (Number(input.value) === a * b) {
        grownUpUntil = Date.now() + 10 * 60000;
        closeModal();
        resolve(true);
      } else {
        s.querySelector('.err').hidden = false;
        input.value = '';
      }
    };
  });
}

/* ---------- players (the shared record "players": { list: { [id]: player } }) ---------- */
const sorted = (list) => Object.values(list || {}).filter((p) => p?.id && p.name).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
function savePlayers(list) {
  const rec = { list: Object.fromEntries(list.map((p, i) => [p.id, { ...p, order: i }])), at: Date.now() };
  players = sorted(rec.list);
  return store.live.reset('players', rec).catch((err) => {
    console.error(err);
    toast("⚠️ That change didn't save. Check the internet and try again.");
  });
}
// A Sticker Board kid as a player: same id (so their game progress comes along), name, emoji, color, fish.
const fromKid = (k, i) => ({
  id: k.id,
  name: k.name,
  avatar: k.avatar || AVATARS[i % AVATARS.length],
  color: k.color || COLORS[i % COLORS.length],
  sticker: k.sticker || '⭐',
  ...(k.fish ? { fish: k.fish } : {}),
});
async function importFromBoard({ ask = false } = {}) {
  let kids = [];
  try {
    kids = await store.boardKids();
  } catch (err) {
    console.error('Could not read the Sticker Board', err);
  }
  const fresh = kids.filter((k) => k?.id && k.name && !playerById(k.id));
  if (!fresh.length) {
    if (ask) toast(kids.length ? 'Everyone from the Sticker Board is already here.' : 'No Sticker Board found on this device.');
    return;
  }
  if (ask && !(await confirmDialog('Copy from the Sticker Board', `Add ${fresh.map((k) => k.name).join(' and ')}, with their game progress?`, 'Add'))) return;
  await savePlayers([...players, ...fresh.map((k, i) => fromKid(k, players.length + i))]);
  render();
}

/* ---------- views ---------- */
function topbar(left, title, right = '') {
  return `<header class="topbar">
    <div class="tb-left">${left}</div>
    <h1>${title}</h1>
    <div class="tb-right">${right}</div>
  </header>`;
}
const back = (href, label) => `<a class="btn ghost back" href="${href}">‹ ${esc(label)}</a>`;

function homeView() {
  const cards = players
    .map(
      (p) => `<a class="player-card" href="${playerHref(p, 'play')}" style="--kid:${esc(p.color)}">
        <span class="player-avatar">${esc(p.avatar)}</span>
        <span class="player-name">${esc(p.name)}</span>
      </a>`
    )
    .join('');
  return (
    topbar('', '🎮 Game Room', '<a class="icon-btn" href="#/settings" aria-label="Grown-up settings">⚙️</a>') +
    `<main class="players">
      ${cards ? `<h2 class="players-ask">Who's playing?</h2><div class="player-grid">${cards}</div>` : `<p class="empty">${heard ? 'Tap ⚙️ to add a player.' : 'Loading…'}</p>`}
    </main>`
  );
}

let editing = null; // settings: the player being edited (a copy), or null
function settingsView() {
  const rows = players
    .map(
      (p, i) => `<div class="player-row" style="--kid:${esc(p.color)}">
        <span class="player-avatar sm">${esc(p.avatar)}</span>
        <b>${esc(p.name)}</b>
        <span class="row-btns">
          <button class="icon-btn small" data-act="up" data-id="${esc(p.id)}" aria-label="Move up" ${i ? '' : 'disabled'}>⬆️</button>
          <button class="btn ghost small" data-act="edit" data-id="${esc(p.id)}">Edit</button>
        </span>
      </div>`
    )
    .join('');
  const user = store.auth?.user;
  return (
    topbar(back('#/', 'Players'), '⚙️ Settings') +
    `<main class="settings gr-settings">
      <section class="panel">
        <h2>Players</h2>
        <div class="player-rows">${rows || '<p class="hint">No players yet.</p>'}</div>
        <div class="row">
          <button class="btn go" data-act="add">➕ Add a player</button>
          <button class="btn ghost" data-act="import">⭐ Copy from the Sticker Board</button>
        </div>
      </section>
      <section class="panel">
        <h2>This device</h2>
        <label class="check"><input type="checkbox" data-act="sound" ${soundOn() ? 'checked' : ''}> Sounds</label>
        <label class="check"><input type="checkbox" data-act="speech" ${speechOn() ? 'checked' : ''}> Read instructions out loud</label>
      </section>
      <section class="panel">
        <h2>Syncing</h2>
        ${
          store.auth
            ? `<p class="hint">Signed in as ${esc(user?.email || '…')}. Players and game progress sync between your devices.</p>
               <button class="btn ghost" data-act="signout">Sign out</button>`
            : `<p class="hint">${store.syncUnavailable ? "Sync couldn't start. Connect to the internet and reopen the app." : 'Saving on this device only.'}</p>`
        }
      </section>
    </main>`
  );
}

function editSheet(p) {
  editing = { ...p };
  const draw = () => {
    const s = openModal(`
      <form class="player-edit">
        <h2>${playerById(p.id) ? 'Edit player' : 'New player'}</h2>
        <label>Name<input class="field wide" name="name" maxlength="20" value="${esc(editing.name)}" required></label>
        <p class="label">Picture</p>
        <div class="avatar-pick">${AVATARS.map((a) => `<button type="button" class="avatar-btn${a === editing.avatar ? ' on' : ''}" data-av="${a}">${a}</button>`).join('')}</div>
        <p class="label">Color</p>
        <div class="swatches">${COLORS.map((c) => `<button type="button" class="swatch-btn${c === editing.color ? ' on' : ''}" data-col="${c}" style="background:${c}" aria-label="Color"></button>`).join('')}</div>
        <div class="row end">
          ${playerById(p.id) ? '<button type="button" class="btn danger" data-k="remove">Remove</button><span class="grow"></span>' : ''}
          <button type="button" class="btn ghost" data-k="no">Cancel</button>
          <button class="btn go">Save</button>
        </div>
      </form>`);
    const form = s.querySelector('form');
    s.addEventListener('click', async (e) => {
      const av = e.target.closest('[data-av]')?.dataset.av;
      const col = e.target.closest('[data-col]')?.dataset.col;
      const k = e.target.closest('[data-k]')?.dataset.k;
      if (av || col) {
        editing.name = form.name.value;
        if (av) editing.avatar = av;
        if (col) editing.color = col;
        return draw();
      }
      if (k === 'no') return closeModal();
      if (k === 'remove') {
        closeModal();
        const ok = await confirmDialog(`Remove ${p.name}?`, `${p.name} won't show in the Game Room any more. (Kids from the Sticker Board can be added back, with their game progress, using “Copy from the Sticker Board”.)`, 'Remove', true);
        if (ok) await savePlayers(players.filter((x) => x.id !== p.id));
        render();
      }
    });
    form.onsubmit = async (e) => {
      e.preventDefault();
      const name = form.name.value.trim();
      if (!name) return;
      closeModal();
      const next = { ...editing, name };
      await savePlayers(playerById(p.id) ? players.map((x) => (x.id === p.id ? next : x)) : [...players, next]);
      render();
    };
  };
  draw();
}

app.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b || !app.querySelector('.gr-settings')) return;
  const act = b.dataset.act;
  if (act === 'add') editSheet({ id: uid(), name: '', avatar: AVATARS[players.length % AVATARS.length], color: COLORS[players.length % COLORS.length], sticker: '⭐' });
  else if (act === 'edit') editSheet(playerById(b.dataset.id));
  else if (act === 'up') {
    const i = players.findIndex((p) => p.id === b.dataset.id);
    if (i > 0) {
      const list = [...players];
      [list[i - 1], list[i]] = [list[i], list[i - 1]];
      await savePlayers(list);
      render();
    }
  } else if (act === 'import') importFromBoard({ ask: true });
  else if (act === 'signout') {
    if (!(await confirmDialog('Sign out', 'Sign this device out of the Game Room? Nothing is deleted.', 'Sign out'))) return;
    await store.auth.signOut();
    location.hash = '#/';
    location.reload();
  }
});
app.addEventListener('change', (e) => {
  const act = e.target.dataset?.act;
  if (act === 'sound') device.set(SOUND_KEY, e.target.checked);
  if (act === 'speech') setSpeech(e.target.checked);
});

/* ---------- the games (games.js) ---------- */
const games = createGames({
  app,
  store,
  esc,
  uid,
  kidById: playerById,
  kidHref: playerHref,
  topbar,
  back,
  celebrate,
  chime,
  data: () => ({ kids: players, settings: {} }),
});

/* ---------- routing ---------- */
function parseRoute() {
  try {
    const [view = 'home', id, sub, arg] = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
    return { view, id, sub, arg };
  } catch {
    return { view: 'home' };
  }
}

let settingsOk = false; // passed the grown-up check for this visit to Settings
async function render() {
  const r = parseRoute();
  const p = r.view === 'p' ? playerById(r.id) : null;
  if (p && games.isRoute(r.sub || 'play')) {
    games.render(p, { ...r, sub: r.sub || 'play' });
    window.__appStarted = true;
    return;
  }
  games.leave();
  if (r.view === 'p' && !heard) return; // the player list is still loading
  if (r.view !== 'settings') settingsOk = false;
  if (r.view === 'settings' && !settingsOk) {
    if (!(await grownUpCheck())) {
      location.hash = '#/';
      return;
    }
    settingsOk = true;
  }
  if (r.view !== 'home' && r.view !== 'settings') {
    if (location.hash && location.hash !== '#/') location.hash = '#/';
  }
  const a = document.activeElement;
  if (r.view === 'settings' && !modalRoot.hidden) return; // don't redraw under an open dialog
  if (a && app.contains(a) && a.matches('input')) return;
  app.innerHTML = r.view === 'settings' ? settingsView() : homeView();
  window.__appStarted = true;
}

/* ---------- start ---------- */
function authMessage(err) {
  const code = err?.code || '';
  if (/invalid-credential|wrong-password|user-not-found|invalid-email/.test(code)) return "That email or password didn't work.";
  if (/too-many-requests/.test(code)) return 'Too many tries. Wait a minute, then try again.';
  if (/network-request-failed/.test(code)) return 'No internet connection. Connect and try again.';
  return 'Sign-in failed. Please try again.';
}
function showSignIn(message = '', email = '') {
  window.__appStarted = true;
  app.innerHTML = `<main class="signin">
    <div class="panel signin-card">
      <div class="signin-logo">🎮</div>
      <h1>Game Room</h1>
      <p class="hint">Grown-ups: sign in once on this device, with the same account as the Sticker Board.</p>
      <form id="signin-form">
        <label>Email<input class="field wide" type="email" name="email" autocomplete="username" value="${esc(email)}" required></label>
        <label>Password<input class="field wide" type="password" name="password" autocomplete="current-password" required></label>
        <p class="err"${message ? '' : ' hidden'}>${esc(message)}</p>
        <button class="btn go wide-btn">Sign in</button>
      </form>
      <button type="button" class="link" id="forgot-pw">Forgot password?</button>
    </div>
  </main>`;
  const form = document.getElementById('signin-form');
  form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button');
    btn.disabled = true;
    btn.textContent = 'Signing in…';
    try {
      await store.auth.signIn(form.email.value, form.password.value);
      start();
    } catch (err) {
      console.error(err);
      showSignIn(authMessage(err), form.email.value);
    }
  };
  document.getElementById('forgot-pw').onclick = async () => {
    const addr = form.email.value.trim();
    if (!addr) return showSignIn('Type your email above first, then tap “Forgot password?”.');
    try {
      await store.auth.sendReset(addr);
      showSignIn(`If ${addr} has an account, a reset email is on its way.`, addr);
    } catch (err) {
      showSignIn(authMessage(err), addr);
    }
  };
}

let started = false;
function start() {
  if (started) return;
  started = true;
  render();
  store.live.watch(
    'players',
    async (rec) => {
      const first = !heard;
      heard = true;
      players = sorted(rec?.list);
      // The very first time (no player list anywhere yet): start from the Sticker Board's kids.
      if (first && !rec?.at && !players.length) await importFromBoard();
      if (first) games.start(); // stickers sent between devices pop up
      render();
    },
    (err) => {
      console.error(err);
      heard = true;
      render();
      toast("⚠️ Couldn't load the players. Check the internet, then reopen the app.");
    }
  );
}

async function init() {
  window.addEventListener('hashchange', () => {
    render();
    window.scrollTo(0, 0);
  });
  window.addEventListener('sync-offline', () => toast("⚠️ This device isn't getting updates. Check the internet connection."));
  if ('serviceWorker' in navigator && !['localhost', '127.0.0.1'].includes(location.hostname)) {
    navigator.serviceWorker.register('sw.js').catch((err) => console.error('Offline support unavailable', err));
  }
  if (store.syncUnavailable) toast("⚠️ Sync couldn't start. Connect to the internet and reopen the app.");
  if (store.auth && !(await store.auth.ready())) return showSignIn();
  start();
}

init();
