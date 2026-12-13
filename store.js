/*
 * store.js — the ONLY file that decides where the Game Room saves things.
 *
 *   store.live     small shared records (game progress backups, playing together, the player list):
 *                    live.watch(name, cb, onError) -> unsubscribe()   cb(record) now and whenever it changes
 *                    live.update(name, fields)     -> Promise          deep-merges fields into the record
 *                    live.reset(name, record)      -> Promise          replaces the record
 *                    live.shared                   true when records sync between devices
 *                    live.pace()                   'normal', 'slow' or 'rest': today's allowance (cloud.js)
 *   store.auth     sign in/out: ready(), user ({ uid, isAnonymous, email }), signIn, signOut, sendReset,
 *                  joinAsGuest() (a friend's device: no email or password)
 *   store.club     the Game Club (see cloud.js): open(id), openFamily(), watch(cb), watchRequests(cb),
 *                  approve(r), decline(r), removeMember(uid), requestJoin(id, info), watchMyRequest(id, cb),
 *                  cancelMyRequest(id)
 *   store.boardKids()  -> Promise<kids[]>   the Sticker Board's kids, to start the player list from
 *   device         small saves that stay on this device: device.get(name), device.set(name, value)
 *   pendingJoin    the join link a friend's device opened: remember(id), recall(), forget(). Kept in a
 *                  cookie, because an iPad copies Safari's cookies (not its other saves) into an app added
 *                  to the Home Screen, and that app opens without the ?join=… part of the link.
 *
 * Which store is used:
 *   - firebase-config.js has no config  -> this device only (records shared between tabs, for testing).
 *                                          A tab opened with ?join=… plays a friend's device.
 *   - firebase-config.js has a config   -> syncs through Firebase (cloud.js)
 *
 * Saved names on this device start with "stickerBoard." on purpose: the Game Room lives on the same web
 * address as the Sticker Board, so progress saved there (Roll Along, Fruit Hop, …) is picked up here as is.
 */
import { firebaseConfig, FAMILY_ID } from './firebase-config.js';

const PREFIX = 'stickerBoard.';
const BOARD_KEY = 'stickerBoard.v1'; // the Sticker Board's own copy on this device (no sync)

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function deepMerge(a, b) {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = isObj(v) && isObj(a[k]) ? deepMerge(a[k], v) : v;
  return out;
}

export const device = {
  get(name) {
    try {
      return JSON.parse(localStorage.getItem(PREFIX + name) || 'null');
    } catch {
      return null;
    }
  },
  set(name, value) {
    try {
      localStorage.setItem(PREFIX + name, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  },
};

const JOIN_COOKIE = PREFIX + 'join';
const cookiePath = () => location.pathname.replace(/[^/]*$/, '') || '/';
export const pendingJoin = {
  remember(id) {
    try {
      document.cookie = `${JOIN_COOKIE}=${encodeURIComponent(id)}; path=${cookiePath()}; max-age=${60 * 60 * 24 * 30}; SameSite=Lax`;
    } catch {}
  },
  recall() {
    try {
      const hit = document.cookie.split('; ').find((c) => c.startsWith(JOIN_COOKIE + '='));
      return hit ? decodeURIComponent(hit.slice(JOIN_COOKIE.length + 1)) || null : null;
    } catch {
      return null;
    }
  },
  forget() {
    try {
      document.cookie = `${JOIN_COOKIE}=; path=${cookiePath()}; max-age=0; SameSite=Lax`;
    } catch {}
  },
};

// Records for a store without sync: shared between tabs on this device only.
function localLive(baseOf = () => '') {
  const ROOT = PREFIX + 'live.';
  const key = (name) => ROOT + baseOf() + name;
  const read = (name) => {
    try {
      return JSON.parse(localStorage.getItem(key(name)) || '{}');
    } catch {
      return {};
    }
  };
  const listeners = new Map();
  const emit = (name) => listeners.get(name)?.forEach((cb) => cb(read(name)));
  window.addEventListener('storage', (e) => {
    if (e.key?.startsWith(ROOT + baseOf())) emit(e.key.slice((ROOT + baseOf()).length));
  });
  const write = (name, rec) => {
    localStorage.setItem(key(name), JSON.stringify(rec));
    emit(name);
  };
  return {
    shared: false,
    pace: () => 'normal', // see cloud.js: only synced play has a daily allowance
    usedToday: () => 0,
    watch(name, cb) {
      if (!listeners.has(name)) listeners.set(name, new Set());
      listeners.get(name).add(cb);
      setTimeout(() => cb(read(name)), 0);
      return () => listeners.get(name)?.delete(cb);
    },
    async update(name, fields) {
      write(name, deepMerge(read(name), fields));
    },
    async reset(name, rec) {
      write(name, rec);
    },
  };
}

/*
 * The Game Club without sync, for testing on one computer: the same calls as cloud.js, kept in this
 * browser. Each tab is a device: a tab opened with ?join=… is a friend's device, any other tab the family's.
 */
function localClub(state) {
  const K = (k) => PREFIX + 'club.' + k;
  const get = (k, d = null) => {
    try {
      return JSON.parse(localStorage.getItem(K(k))) ?? d;
    } catch {
      return d;
    }
  };
  const set = (k, v) => {
    localStorage.setItem(K(k), JSON.stringify(v));
    window.dispatchEvent(new StorageEvent('storage', { key: K(k) }));
  };
  const follow = (k, read, cb) => {
    const h = (e) => e.key === K(k) && cb(read());
    window.addEventListener('storage', h);
    setTimeout(() => cb(read()), 0);
    return () => window.removeEventListener('storage', h);
  };
  const uid = () => state.user?.uid;
  return {
    id: null,
    open(id) {
      this.id = id;
      state.base = id + '.';
    },
    async openFamily() {
      let id = get('family');
      if (!id) {
        id = 'c' + Math.random().toString(36).slice(2, 12);
        set(id, { members: {}, at: Date.now() });
        set('family', id);
        // copy the records from before the club
        for (const [k, v] of Object.entries(localStorage)) {
          if (k.startsWith(PREFIX + 'live.') && !k.slice((PREFIX + 'live.').length).startsWith('c')) {
            localStorage.setItem(PREFIX + 'live.' + id + '.' + k.slice((PREFIX + 'live.').length), v);
          }
        }
      }
      this.open(id);
      return id;
    },
    watch(cb, onError) {
      const id = this.id;
      return follow(id, () => get(id), (c) => {
        if (state.user?.isAnonymous && !c?.members?.[uid()]) return onError?.(Object.assign(new Error('not a member'), { code: 'permission-denied' }));
        cb(c);
      });
    },
    watchRequests(cb) {
      const id = this.id;
      return follow(id + '.requests', () => Object.entries(get(id + '.requests', {})).map(([u, r]) => ({ uid: u, ...r })), cb);
    },
    async approve(r) {
      const c = get(this.id, { members: {} });
      c.members[r.uid] = { name: r.name, players: [r.playerId], at: Date.now() };
      set(this.id, c);
      const q = get(this.id + '.requests', {});
      q[r.uid] = { ...q[r.uid], status: 'approved' };
      set(this.id + '.requests', q);
    },
    async decline(r) {
      const q = get(this.id + '.requests', {});
      q[r.uid] = { ...q[r.uid], status: 'declined' };
      set(this.id + '.requests', q);
    },
    async removeMember(u) {
      const c = get(this.id, { members: {} });
      delete c.members[u];
      set(this.id, c);
      const q = get(this.id + '.requests', {});
      delete q[u];
      set(this.id + '.requests', q);
    },
    async requestJoin(id, info) {
      if (!get(id)) throw Object.assign(new Error('no such club'), { code: 'permission-denied' });
      const q = get(id + '.requests', {});
      q[uid()] = { ...info, status: 'waiting', at: Date.now() };
      set(id + '.requests', q);
    },
    watchMyRequest(id, cb) {
      return follow(id + '.requests', () => get(id + '.requests', {})[uid()] || null, cb);
    },
    async cancelMyRequest(id) {
      const q = get(id + '.requests', {});
      delete q[uid()];
      set(id + '.requests', q);
    },
  };
}

function localStore() {
  navigator.storage?.persist?.().catch(() => {});
  // This tab's pretend sign-in: the family's, or (opened with ?join=…) a friend's device.
  const guestTab = new URLSearchParams(location.search).has('join') || sessionStorage.getItem('gr.guestUid');
  const state = { base: '', user: null };
  if (!guestTab) state.user = { uid: 'family', isAnonymous: false, email: 'this device' };
  else if (sessionStorage.getItem('gr.guestUid')) state.user = { uid: sessionStorage.getItem('gr.guestUid'), isAnonymous: true };
  return {
    name: 'this device',
    local: true,
    auth: {
      ready: async () => state.user,
      get user() {
        return state.user;
      },
      async joinAsGuest() {
        const u = 'g' + Math.random().toString(36).slice(2, 10);
        sessionStorage.setItem('gr.guestUid', u);
        state.user = { uid: u, isAnonymous: true };
      },
      async signOut() {
        sessionStorage.removeItem('gr.guestUid');
        state.user = guestTab ? null : state.user;
      },
    },
    club: localClub(state),
    live: localLive(() => state.base),
    async boardKids() {
      try {
        return JSON.parse(localStorage.getItem(BOARD_KEY) || 'null')?.kids || [];
      } catch {
        return [];
      }
    },
  };
}

async function pickStore() {
  if (!firebaseConfig) return localStore();
  try {
    const { createCloudStore } = await import('./cloud.js');
    return await createCloudStore(firebaseConfig, FAMILY_ID);
  } catch (err) {
    console.error('Sync could not start', err);
    return { ...localStore(), name: 'offline', syncUnavailable: true };
  }
}

const store = await pickStore();
export default store;
