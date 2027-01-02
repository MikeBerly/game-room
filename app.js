/*
 * app.js — the Game Room: pick who's playing, then play.
 *
 * Two kinds of device:
 *   family   signed in with the family's email and password: sees every player, manages players, and
 *            approves friends' devices (⚙️ Settings → Friends' devices).
 *   guest    a friend's device: opened the family's join link (?join={clubId}), asked to join with its own
 *            player, and a grown-up approved it. Sees only its own player(s), but plays together with everyone.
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
import store, { device, pendingJoin } from './store.js';
import { createGames } from './games.js';
import { getAudio } from './sound.js';
import { speechOn, setSpeech } from './speech.js';

const app = document.getElementById('app');
const modalRoot = document.getElementById('modal');
const toastEl = document.getElementById('toast');

const COLORS = ['#ec4899', '#3b82f6', '#22c55e', '#f59e0b', '#8b5cf6', '#ef4444', '#14b8a6', '#f97316'];
const AVATARS = ['🦄', '🦖', '🐱', '🐶', '🦊', '🐼', '🐸', '🐵', '🦁', '🐯', '🐰', '🐧', '🦋', '🐙', '🚀', '⚽', '🌈', '⭐', '👑', '🤖'];
const SOUND_KEY = 'gameRoom.sound';
const SHOWN_KEY = 'gameRoom.shown'; // who shows on this device's first screen: [id], or 'all'
const HIDDEN_KEY = 'gameRoom.hidden'; // (how that was saved for one day: who doesn't)

let players = []; // [{ id, name, avatar, color, sticker, fish, order }]
let heard = false; // the player list has loaded
let guest = false; // this is a friend's device (see the top of this file)
let club = null; // the Game Club's document: { members: { [deviceUid]: { name, players, at } } }
let clubError = null; // family: the Game Club couldn't open (its Firebase rules aren't published yet)
let requests = []; // family: friends' devices asking to join

/* ---------- helpers ---------- */
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const playerById = (id) => players.find((p) => p.id === id);
// The players to pick from on this device: all of them, or a friend's device's own.
const myPlayers = () => (guest ? players.filter((p) => club?.members?.[store.auth.user?.uid]?.players?.includes(p.id)) : players);
// The players on this iPad: a friend's device has its own; the family's iPad has everyone but friends' players.
const homePlayers = () => {
  if (guest) return myPlayers();
  const theirs = new Set(Object.values(club?.members || {}).flatMap((m) => m.players || []));
  return players.filter((p) => !theirs.has(p.id));
};
// Who shows on this device's "Who's playing?" screen, kept on this device only: a list of ids once a grown-up has said whose
// device it is (or ticked names in ⚙️ Settings), and before that everybody. The others can still be picked to play together.
const shownIds = () => {
  const on = device.get(SHOWN_KEY), off = device.get(HIDDEN_KEY);
  if (on === 'all') return players.map((p) => p.id);
  return on || (off ? players.map((p) => p.id).filter((id) => !off.includes(id)) : null);
};
const shownPlayers = () => {
  const on = shownIds(), list = on ? myPlayers().filter((p) => on.includes(p.id)) : [];
  return list.length ? list : myPlayers();
};
/** Nobody has said yet whose device this is. */
const nobodysDevice = () => !guest && heard && players.length > 1 && !shownIds();
async function askWhose() {
  if (!(await grownUpCheck())) return;
  const s = openModal(`
    <h2>Whose device is this?</h2>
    <p>Only they will show here, and the games open straight away. You can add others any time: ⚙️ Settings, “Who shows on this device”.</p>
    <div class="player-grid whose">${homePlayers().map((p) => `<button class="player-card" data-whose="${esc(p.id)}" style="--kid:${esc(p.color)}"><span class="player-avatar">${esc(p.avatar)}</span><span class="player-name">${esc(p.name)}</span></button>`).join('')}</div>
    <div class="row end"><button class="btn ghost" data-whose="">Everyone</button></div>`);
  s.addEventListener('click', (e) => {
    const id = e.target.closest('[data-whose]')?.dataset.whose;
    if (id == null) return;
    device.set(SHOWN_KEY, id ? [id] : 'all');
    closeModal();
    render();
  });
}
const waiting = () => requests.filter((r) => r.status === 'waiting');
const joinLink = () => `${location.origin}${location.pathname}?join=${encodeURIComponent(store.club.id || '')}`;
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
  return store.live.reset('players', rec).then(() => true).catch((err) => {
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
  const cards = shownPlayers()
    .map(
      (p) => {
        const turns = games.turnsOf(p);
        return `<a class="player-card" href="${playerHref(p, 'play')}" style="--kid:${esc(p.color)}">
        <span class="player-avatar">${esc(p.avatar)}</span>
        <span class="player-name">${esc(p.name)}</span>
        ${turns.length ? `<span class="player-turns">${turns.map((t) => `<span>⏰ ${t.emoji} ${esc(t.text)}</span>`).join('')}</span>` : ''}
      </a>`;
      }
    )
    .join('');
  return (
    topbar('', '🎮 Game Room', '<a class="icon-btn" href="#/settings" aria-label="Grown-up settings">⚙️</a>') +
    `<main class="players">
      ${
        !guest && waiting().length
          ? `<a class="gr-notice" href="#/settings">🔔 ${esc(waiting().map((r) => r.name).join(' and '))} ${waiting().length > 1 ? 'want' : 'wants'} to join. Grown-ups: tap here.</a>`
          : ''
      }
      ${nobodysDevice() ? '<button class="gr-notice" data-whose-ask>📱 Whose device is this? Grown-ups: tap here once, and only they show here.</button>' : ''}
      ${cards ? `<h2 class="players-ask">Who's playing?</h2><div class="player-grid">${cards}</div>` : `<p class="empty">${!heard ? 'Loading…' : guest ? 'Getting your player ready…' : 'Tap ⚙️ to add a player.'}</p>`}
    </main>`
  );
}

let editing = null; // settings: the player being edited (a copy), or null
function friendsPanel() {
  if (clubError)
    return `<section class="panel"><h2>👫 Friends' devices</h2>
      <p class="hint">Not switched on yet: the Game Club needs its Firebase rules published first.</p></section>`;
  if (!store.club?.id) return '';
  const row = (r, btns) => `<div class="player-row" style="--kid:${esc(r.color || '#8b5cf6')}">
      <span class="player-avatar sm">${esc(r.avatar || '🙂')}</span><b>${esc(r.name)}</b><span class="row-btns">${btns}</span></div>`;
  const asking = waiting()
    .map((r) => row(r, `<button class="btn go small" data-act="approve" data-uid="${esc(r.uid)}">Approve</button><button class="btn ghost small" data-act="decline" data-uid="${esc(r.uid)}">Decline</button>`))
    .join('');
  const devices = Object.entries(club?.members || {})
    .map(([u, m]) => {
      const p = playerById(m.players?.[0]) || {};
      return row({ name: m.name, avatar: p.avatar, color: p.color }, `<button class="btn ghost small" data-act="remove-device" data-uid="${esc(u)}">Remove</button>`);
    })
    .join('');
  return `<section class="panel">
    <h2>👫 Friends' devices</h2>
    <p class="hint">Send this link to a friend's grown-up. Their device asks to join with a player of its own, and you approve it here.
      Friends' devices only see the games, never the Sticker Board.</p>
    <div class="join-link">
      <input class="field wide" readonly value="${esc(joinLink())}">
      <button class="btn ghost small" data-act="copy-link">Copy</button>
      ${navigator.share ? '<button class="btn ghost small" data-act="share-link">Share</button>' : ''}
    </div>
    ${asking ? `<h3>Asking to join</h3><div class="player-rows">${asking}</div>` : ''}
    <h3>Approved devices</h3>
    <div class="player-rows">${devices || '<p class="hint">None yet.</p>'}</div>
  </section>`;
}

// 📞 FaceTime addresses for the Call buttons. Kept on this device only (never synced or uploaded).
function callsPanel() {
  const mine = new Set(myPlayers().map((p) => p.id));
  const theirs = new Set(Object.values(club?.members || {}).flatMap((m) => m.players || []));
  const pals = players.filter((p) => (guest ? !mine.has(p.id) : theirs.has(p.id)));
  if (!pals.length) return '';
  const book = device.get('facetime') || {};
  return `<section class="panel">
    <h2>📞 FaceTime calls</h2>
    <p class="hint">Type the phone number or Apple Account email that FaceTime uses on each friend's iPad, and a 📞 Call button
      shows up in the Together games. Saved on this device only. This iPad needs to be signed in to FaceTime (Settings → FaceTime).</p>
    <div class="player-rows">${pals
      .map(
        (p) => `<label class="player-row call-set" style="--kid:${esc(p.color || '#8b5cf6')}">
          <span class="player-avatar sm">${esc(p.avatar || '🙂')}</span><b>${esc(p.name)}</b>
          <input class="field" data-ft="${esc(p.id)}" type="text" inputmode="email" autocomplete="off" autocapitalize="off" spellcheck="false"
            placeholder="Phone or email" value="${esc(book[p.id] || '')}"></label>`
      )
      .join('')}</div>
  </section>`;
}

function guestSettingsView() {
  const mine = myPlayers().map((p) => `${esc(p.avatar)} ${esc(p.name)}`).join(', ');
  return (
    topbar(back('#/', 'Players'), '⚙️ Settings') +
    `<main class="settings gr-settings">
      <section class="panel">
        <h2>This device</h2>
        <label class="check"><input type="checkbox" data-act="sound" ${soundOn() ? 'checked' : ''}> Sounds</label>
        <label class="check"><input type="checkbox" data-act="speech" ${speechOn() ? 'checked' : ''}> Read instructions out loud</label>
      </section>
      <section class="panel">
        <h2>👫 Joined a friend's Game Room</h2>
        <p class="hint">This device plays as ${mine || 'its own player'}. Only the family who sent the link can add or remove players.</p>
        <button class="btn ghost" data-act="leave">Leave this Game Room</button>
      </section>
      ${callsPanel()}
    </main>`
  );
}

function settingsView() {
  if (guest) return guestSettingsView();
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
      ${friendsPanel()}
      ${callsPanel()}
      <section class="panel">
        <h2>This device</h2>
        ${players.length > 1 ? `<h3>Who shows on this device</h3>
        <p class="hint">Untick a name to leave it off “Who's playing?” here. Other devices stay as they are, and everyone can still be picked to play together. With only one name ticked, the games open straight away.</p>
        <div class="who-shows">${players.map((p) => `<label class="check"><input type="checkbox" data-show="${esc(p.id)}" ${shownPlayers().includes(p) ? 'checked' : ''}> ${esc(p.avatar)} ${esc(p.name)}</label>`).join('')}</div>` : ''}
        <label class="check"><input type="checkbox" data-act="sound" ${soundOn() ? 'checked' : ''}> Sounds</label>
        <label class="check"><input type="checkbox" data-act="speech" ${speechOn() ? 'checked' : ''}> Read instructions out loud</label>
      </section>
      <section class="panel">
        <h2>Syncing</h2>
        ${
          !store.local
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
        ${playerById(p.id) ? '<div class="row"><button type="button" class="btn ghost" data-k="rollover">🟠 Start Roll Along over</button></div>' : ''}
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
      if (k === 'rollover') {
        closeModal();
        const ok = await confirmDialog(`Start ${p.name}'s Roll Along over?`, `${p.name}'s medals, gems, coins, balls and best times in Roll Along go back to nothing, on every device. Roads ${p.name} built and all other games stay as they are.`, 'Start over', true);
        if (ok) savePlayers(players.map((x) => (x.id === p.id ? { ...x, rollFresh: Date.now() } : x))).then((saved) => saved && toast(`${p.name} starts Roll Along from the beginning.`));
        render();
      }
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
      if (!playerById(p.id) && shownIds() && device.get(SHOWN_KEY) !== 'all') device.set(SHOWN_KEY, [...shownIds(), p.id]); // (a new player shows where they were added)
      await savePlayers(playerById(p.id) ? players.map((x) => (x.id === p.id ? next : x)) : [...players, next]);
      render();
    };
  };
  draw();
}

app.addEventListener('click', (e) => e.target.closest('[data-whose-ask]') && askWhose());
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
  else if (act === 'approve') {
    const r = requests.find((x) => x.uid === b.dataset.uid);
    if (!r) return;
    b.disabled = true;
    try {
      // the friend's player joins the list, then their device is let in
      if (!playerById(r.playerId)) {
        const p = { id: r.playerId, name: r.name, avatar: r.avatar || '🙂', color: r.color || COLORS[0], sticker: '⭐' };
        await savePlayers([...players, p]);
      }
      await store.club.approve(r);
      toast(`✅ ${r.name} can play now.`);
    } catch (err) {
      console.error(err);
      toast("⚠️ That didn't work. Check the internet and try again.");
    }
    render();
  } else if (act === 'decline') {
    const r = requests.find((x) => x.uid === b.dataset.uid);
    if (r) await store.club.decline(r).catch((err) => console.error(err));
    render();
  } else if (act === 'remove-device') {
    const m = club?.members?.[b.dataset.uid];
    if (!m) return;
    const ok = await confirmDialog(`Remove ${m.name}'s device?`, `That device won't be able to open your Game Room any more. ${m.name} stays in the player list (remove them there too if you like).`, 'Remove', true);
    if (!ok) return;
    await store.club.removeMember(b.dataset.uid).catch((err) => (console.error(err), toast("⚠️ That didn't work. Try again.")));
    render();
  } else if (act === 'copy-link') {
    const input = app.querySelector('.join-link input');
    try {
      await navigator.clipboard.writeText(input.value);
      toast('📋 Link copied');
    } catch {
      input.select();
      toast('Select the link and copy it');
    }
  } else if (act === 'share-link') {
    navigator.share({ title: 'Join our Game Room', text: 'Open this to play games with us:', url: joinLink() }).catch(() => {});
  } else if (act === 'leave') {
    if (!(await confirmDialog('Leave this Game Room?', "This device won't be able to play there any more, until it asks to join again.", 'Leave', true))) return;
    await store.club.cancelMyRequest(store.club.id).catch(() => {});
    device.set(CLUB_KEY, null);
    pendingJoin.forget();
    await store.auth.signOut();
    location.hash = '#/';
    location.reload();
  }
  else if (act === 'signout') {
    if (!(await confirmDialog('Sign out', 'Sign this device out of the Game Room? Nothing is deleted.', 'Sign out'))) return;
    device.set(FAMILY_CLUB_KEY, null);
    await store.auth.signOut();
    location.hash = '#/';
    location.reload();
  }
});
app.addEventListener('change', (e) => {
  const ft = e.target.closest('[data-ft]');
  if (ft) {
    const book = device.get('facetime') || {};
    const v = ft.value.trim();
    if (v) book[ft.dataset.ft] = v;
    else delete book[ft.dataset.ft];
    device.set('facetime', book);
    return;
  }
  const who = e.target.dataset?.show;
  if (who) {
    const on = [...app.querySelectorAll('[data-show]')].filter((q) => q.checked).map((q) => q.dataset.show);
    if (!on.length) {
      e.target.checked = true;
      return toast('Somebody has to stay on this device.');
    }
    device.set(SHOWN_KEY, on.length === players.length ? 'all' : on);
    return;
  }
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
  soundOn,
  chime,
  // home: the players who play on this iPad (not friends' players), for "two players on this iPad".
  data: () => ({ kids: players, home: homePlayers(), settings: {} }),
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

// A turn changed somewhere: refresh the "Who's playing?" screen's badges.
window.addEventListener('turns', () => started && parseRoute().view === 'home' && render());

let settingsOk = false; // passed the grown-up check for this visit to Settings
let opened = false; // the first screen has been drawn
async function render() {
  const r = parseRoute();
  if (!opened && heard && (!guest || myPlayers().length)) {
    opened = true;
    // somebody's own device, and a friend's: straight to their games (‹ goes to "Who's playing?" and ⚙️)
    if (r.view === 'home' && (guest || shownIds()) && shownPlayers().length === 1) return location.replace(playerHref(shownPlayers()[0], 'play'));
  }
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
      <p class="hint small-print">Joining a friend's Game Room? Open the link they sent you.</p>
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

/* ---------- a friend's device: ask to join, wait, then play ---------- */
const CLUB_KEY = 'gameRoom.club'; // a friend's device: { id } of the club it joined (or is asking to join)
// A family device keeps its own note of the club and the player list, so the Game Room opens straight away
// even when Firebase can't answer (no connection, or the free daily limit used up).
const FAMILY_CLUB_KEY = 'gameRoom.familyClub'; // { id }
const PLAYERS_KEY = 'gameRoom.players'; // the last player list seen

// An iPad or iPhone in Safari (not yet opened from the Home Screen). iPads say they are Macs, so check for touch.
const iosSafari = () => /iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1 && !navigator.standalone;

// So an app added to the Home Screen from the join page opens on the join page too: its start page keeps
// ?join=…, and the link is also kept in a cookie (see pendingJoin in store.js).
function keepJoinForHomeScreen(id) {
  pendingJoin.remember(id);
  const link = document.querySelector('link[rel="manifest"]');
  if (!link || link.dataset.join === id) return;
  const base = new URL('./', location.href).href;
  const manifest = {
    name: 'Game Room',
    short_name: 'Games',
    start_url: `${base}?join=${encodeURIComponent(id)}`,
    scope: base,
    display: 'standalone',
    background_color: '#f3edff',
    theme_color: '#f3edff',
    icons: [
      { src: base + 'icon-180.png', sizes: '180x180', type: 'image/png' },
      { src: base + 'icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
  link.href = 'data:application/manifest+json,' + encodeURIComponent(JSON.stringify(manifest));
  link.dataset.join = id;
}

function joinView(id, message = '') {
  window.__appStarted = true;
  keepJoinForHomeScreen(id);
  const pick = joinPick;
  app.innerHTML = `<main class="signin">
    <div class="panel signin-card join-card" style="--kid:${esc(pick.color)}">
      <div class="signin-logo">🎮</div>
      <h1>Join the Game Room</h1>
      <p class="hint">A friend invited this device to play games with them. Pick a name and picture, then a grown-up there says yes.</p>
      ${iosSafari() ? `<p class="hint home-first">📲 <b>Want it on the Home Screen?</b> Do that first: tap Share, then <b>Add to Home Screen</b>. Then open <b>Games</b> from the Home Screen and ask to join there.</p>` : ''}
      <form id="join-form" class="player-edit">
        <label>Your name<input class="field wide" name="name" maxlength="20" value="${esc(pick.name)}" required></label>
        <p class="label">Picture</p>
        <div class="avatar-pick">${AVATARS.map((a) => `<button type="button" class="avatar-btn${a === pick.avatar ? ' on' : ''}" data-av="${a}">${a}</button>`).join('')}</div>
        <p class="label">Color</p>
        <div class="swatches">${COLORS.map((c) => `<button type="button" class="swatch-btn${c === pick.color ? ' on' : ''}" data-col="${c}" style="background:${c}" aria-label="Color"></button>`).join('')}</div>
        <p class="err"${message ? '' : ' hidden'}>${esc(message)}</p>
        <button class="btn go wide-btn">🙋 Ask to join</button>
      </form>
      <p class="hint small-print">Grown-ups of this family: <button type="button" class="link" id="family-signin">sign in instead</button></p>
    </div>
  </main>`;
  const form = document.getElementById('join-form');
  form.onclick = (e) => {
    const av = e.target.closest('[data-av]')?.dataset.av;
    const col = e.target.closest('[data-col]')?.dataset.col;
    if (!av && !col) return;
    pick.name = form.name.value;
    if (av) pick.avatar = av;
    if (col) pick.color = col;
    joinView(id, message);
  };
  document.getElementById('family-signin').onclick = () => showSignIn();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const name = form.name.value.trim();
    if (!name) return;
    const btn = form.querySelector('.wide-btn');
    btn.disabled = true;
    btn.textContent = 'Asking…';
    try {
      if (!store.auth.user) await store.auth.joinAsGuest();
      await store.club.requestJoin(id, { name, avatar: pick.avatar, color: pick.color, playerId: uid() });
      device.set(CLUB_KEY, { id });
      waitForApproval(id);
    } catch (err) {
      console.error(err);
      joinView(id, /permission|denied/i.test(String(err?.code || err?.message)) ? "That link didn't work. Ask for a new one." : "Couldn't ask right now. Check the internet and try again.");
    }
  };
}
const joinPick = { name: '', avatar: AVATARS[Math.floor(Math.random() * AVATARS.length)], color: COLORS[Math.floor(Math.random() * COLORS.length)] };

function waitForApproval(id) {
  window.__appStarted = true;
  const stop = store.club.watchMyRequest(
    id,
    (r) => {
      if (r?.status === 'approved') {
        stop?.();
        startGuest(id);
      } else if (r?.status === 'declined') {
        stop?.();
        app.innerHTML = `<main class="signin"><div class="panel signin-card center">
          <div class="signin-logo">🙈</div><h1>Not this time</h1>
          <p class="hint">The grown-up said no. Ask them about it, then try again.</p>
          <button class="btn go wide-btn" id="again">Ask again</button></div></main>`;
        document.getElementById('again').onclick = async () => {
          await store.club.cancelMyRequest(id).catch(() => {});
          joinView(id);
        };
      } else if (!r) {
        stop?.();
        joinView(id);
      } else {
        app.innerHTML = `<main class="signin"><div class="panel signin-card center">
          <div class="signin-logo wiggle">⏳</div><h1>Asking to join…</h1>
          <p class="hint">Waiting for a grown-up there to say yes. The games open by themselves once they do.</p>
          <button class="btn ghost" id="cancel">Cancel</button></div></main>`;
        document.getElementById('cancel').onclick = async () => {
          stop?.();
          await store.club.cancelMyRequest(id).catch(() => {});
          device.set(CLUB_KEY, null);
          joinView(id);
        };
      }
    },
    (err) => {
      console.error(err);
      joinView(id, "Couldn't check right now. Check the internet and try again.");
    }
  );
}

function notConnected(id) {
  window.__appStarted = true;
  app.innerHTML = `<main class="signin"><div class="panel signin-card center">
    <div class="signin-logo">🔌</div><h1>Not connected</h1>
    <p class="hint">This device can't open that Game Room any more. Ask the family who sent the link.</p>
    <button class="btn go wide-btn" id="again">Ask to join again</button></div></main>`;
  document.getElementById('again').onclick = async () => {
    await store.club.cancelMyRequest(id).catch(() => {});
    joinView(id);
  };
}

function startGuest(id) {
  guest = true;
  device.set(CLUB_KEY, { id });
  store.club.open(id);
  let first = true;
  store.club.watch(
    (c) => {
      club = c;
      if (first) {
        first = false;
        start();
      } else render();
    },
    (err) => {
      console.error(err);
      if (/permission|denied/i.test(String(err?.code || err?.message))) notConnected(id);
    }
  );
}

// Shown while a family device waits for Firebase (only when it has no saved copy of the club yet).
// After a while it shows what it's waiting for, and a way to clear this device's copy of the records.
function connecting() {
  window.__appStarted = true;
  const since = Date.now();
  app.innerHTML = `<main class="signin"><div class="panel signin-card center">
    <div class="signin-logo">🎮</div><h1>Connecting…</h1>
    <p class="hint">Getting the Game Room ready. If this takes more than a minute, check the internet connection.</p>
    <button class="btn wide-btn" id="again">Try again</button>
    <div id="conn-more" hidden>
      <button class="btn wide-btn" id="conn-fix">🔧 Fix the connection</button>
      <p class="hint">Clears this iPad's copy of the game records and starts again. Nothing is lost: it all downloads again.</p>
    </div>
    <p class="hint start-why" id="conn-why"></p></div></main>`;
  document.getElementById('again').onclick = () => location.reload();
  document.getElementById('conn-fix').onclick = async (e) => {
    e.target.disabled = true;
    e.target.textContent = 'Fixing…';
    if (store.resetConnection) await store.resetConnection();
    else location.reload();
  };
  const tick = setInterval(() => {
    const why = document.getElementById('conn-why');
    if (started || !why) return clearInterval(tick);
    const secs = Math.round((Date.now() - since) / 1000) + 3;
    const c = store.connection?.() || {};
    if (secs >= 10) {
      why.textContent = `Details: waiting ${secs}s · ${c.step || '?'} · ${c.online === false ? 'offline' : 'online'} · ${
        c.heardServer ? 'server answered' : 'no answer yet'
      } · ${c.longPoll ? 'long polling' : 'normal connection'}${c.inMemory ? ' · in memory' : ''}${c.error ? ' · ' + c.error : ''}`;
    }
    if (secs >= 25) document.getElementById('conn-more').hidden = false;
  }, 1000);
}

async function startFamily() {
  const known = device.get(FAMILY_CLUB_KEY)?.id;
  if (known) {
    // Opened before: start now, and check with Firebase in the background.
    store.club.open(known);
    watchFamilyClub();
    start();
    store.club
      .openFamily()
      .then((id) => id && id !== known && (device.set(FAMILY_CLUB_KEY, { id }), location.reload()))
      .catch((err) => console.warn('Could not check the Game Club', err));
    return;
  }
  const slow = setTimeout(() => !started && connecting(), 3000);
  try {
    const id = await store.club.openFamily();
    if (id) device.set(FAMILY_CLUB_KEY, { id });
    watchFamilyClub();
  } catch (err) {
    // Not switched on yet (Firebase rules) or offline the very first time: keep the family's own records.
    console.warn('The Game Club is not available; using the family records', err);
    clubError = err;
  }
  clearTimeout(slow);
  start();
}
function watchFamilyClub() {
  store.club.watch((c) => ((club = c), render()), (err) => console.error(err));
  store.club.watchRequests(
    (list) => {
      const before = waiting().length;
      requests = list;
      if (waiting().length > before) chime([880, 1174.66]);
      render();
    },
    (err) => console.error(err)
  );
}

let started = false;
function start() {
  if (started) return;
  started = true;
  // The player list saved on this device, until Firebase sends the current one (or if it can't).
  const saved = !guest && device.get(PLAYERS_KEY);
  if (saved && !players.length) {
    players = sorted(saved);
    heard = true;
  }
  let gotList = false;
  render();
  store.live.watch(
    'players',
    async (rec) => {
      const first = !gotList;
      gotList = true;
      heard = true;
      // No list in the record means Firebase has nothing to say (offline with no saved copy of its own, as on
      // an iPad whose Firebase runs in memory): keep the list saved on this device rather than empty it.
      if (rec?.list || !players.length) players = sorted(rec?.list);
      if (!guest && rec?.list) device.set(PLAYERS_KEY, rec.list);
      // The very first time (no player list anywhere yet): start from the Sticker Board's kids.
      if (first && !guest && !rec?.at && !players.length) await importFromBoard();
      if (first) games.start(); // stickers sent between devices pop up
      render();
    },
    (err) => {
      console.error(err);
      heard = true;
      render();
      toast(
        players.length
          ? "⚠️ Can't reach the other iPads right now. Games on this iPad still work."
          : "⚠️ Couldn't load the players. Check the internet, then reopen the app."
      );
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
  const joinId = new URLSearchParams(location.search).get('join') || pendingJoin.recall();
  const user = await store.auth.ready();
  if (user && !user.isAnonymous) return startFamily(); // a family device (a join link changes nothing)
  const mine = device.get(CLUB_KEY)?.id;
  if (user && mine && (!joinId || joinId === mine)) {
    // a friend's device that asked before: approved (play), or still waiting
    let done = false;
    const stop = store.club.watchMyRequest(
      mine,
      (r) => {
        if (done) return;
        done = true;
        setTimeout(() => stop?.(), 0);
        if (r?.status === 'approved') startGuest(mine);
        else if (r) waitForApproval(mine);
        else notConnected(mine);
      },
      () => {
        if (done) return;
        done = true;
        startGuest(mine); // can't read the request: try the club itself (it says if not allowed)
      }
    );
    return;
  }
  if (joinId) return joinView(joinId);
  showSignIn();
}

init();
