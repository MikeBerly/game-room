/*
 * store.js — the ONLY file that decides where the Game Room saves things.
 *
 *   store.live     small shared records (game progress backups, playing together, the player list):
 *                    live.watch(name, cb, onError) -> unsubscribe()   cb(record) now and whenever it changes
 *                    live.update(name, fields)     -> Promise          deep-merges fields into the record
 *                    live.reset(name, record)      -> Promise          replaces the record
 *                    live.shared                   true when records sync between devices
 *   store.auth     sign in/out (only when syncing; null otherwise)
 *   store.boardKids()  -> Promise<kids[]>   the Sticker Board's kids, to start the player list from
 *   device         small saves that stay on this device: device.get(name), device.set(name, value)
 *
 * Which store is used:
 *   - firebase-config.js has no config  -> this device only (records shared between tabs, for testing)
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

// Records for a store without sync: shared between tabs on this device only.
function localLive() {
  const LIVE = PREFIX + 'live.';
  const read = (name) => {
    try {
      return JSON.parse(localStorage.getItem(LIVE + name) || '{}');
    } catch {
      return {};
    }
  };
  const listeners = new Map();
  const emit = (name) => listeners.get(name)?.forEach((cb) => cb(read(name)));
  window.addEventListener('storage', (e) => {
    if (e.key?.startsWith(LIVE)) emit(e.key.slice(LIVE.length));
  });
  const write = (name, rec) => {
    localStorage.setItem(LIVE + name, JSON.stringify(rec));
    emit(name);
  };
  return {
    shared: false,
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

function localStore() {
  navigator.storage?.persist?.().catch(() => {});
  return {
    name: 'this device',
    auth: null,
    live: localLive(),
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
