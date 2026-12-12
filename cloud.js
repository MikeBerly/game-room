/*
 * cloud.js — the Game Room's synced storage (Cloud Firestore + email/password sign-in).
 * Used only through store.js. Same Firebase project and sign-in as the Sticker Board.
 *
 * Firestore layout (read/write only what's listed):
 *   families/{FAMILY_ID}               the Sticker Board's document: only READ, once, to start the player list
 *   families/{FAMILY_ID}/live/{name}   small shared records: the player list, game progress backups,
 *                                      and playing together (the same records the Sticker Board's games used)
 *
 * The start-up safeguards below (broken offline cache, full iPad, no live connection) are the same as
 * the Sticker Board's firebase-store.js.
 */

const SDK = 'https://www.gstatic.com/firebasejs/12.19.0';

/*
 * Firestore's offline cache can get into a broken state on iPad ("INTERNAL ASSERTION FAILED: Unexpected
 * state"), after which nothing syncs until the app restarts. When that happens: restart once; if it happens
 * again straight away, clear this iPad's Firestore cache (the board itself is safe in the cloud) and restart.
 */
const RECOVER_KEY = 'stickerBoard.firestoreRecover';
const isBroken = (err) => /INTERNAL ASSERTION FAILED|Unexpected state/i.test(String(err?.message || err || ''));
let recovering = false;
async function recover(projectId) {
  if (recovering) return;
  let tries = 0;
  try {
    tries = Number(sessionStorage.getItem(RECOVER_KEY)) || 0;
  } catch {}
  if (tries >= 2) return; // already tried both; leave the "can't connect" message up
  recovering = true;
  try {
    sessionStorage.setItem(RECOVER_KEY, String(tries + 1));
  } catch {}
  console.warn('Firestore broke; recovering, step', tries + 1);
  if (tries === 1) {
    try {
      const dbs = (await indexedDB.databases?.()) || [{ name: `firestore/[DEFAULT]/${projectId}/main` }];
      await Promise.all(
        dbs
          .filter((d) => d.name?.startsWith('firestore/'))
          .map((d) => new Promise((res) => {
            const r = indexedDB.deleteDatabase(d.name);
            r.onsuccess = r.onerror = r.onblocked = () => res();
          }))
      );
    } catch {}
  }
  setTimeout(() => location.reload(), 300);
}

/*
 * When an iPad is out of storage space, Firestore can't keep its offline copy ("The quota has been
 * exceeded") and breaks. Then run Firestore from memory instead: syncing still works, and offline the app
 * opens with this device's last copy (the local mirror). Tried again after a few days.
 */
const MEMORY_KEY = 'stickerBoard.firestoreMemoryCache';
const MEMORY_DAYS = 3;
const LOW_SPACE = 10 * 1024 * 1024; // less free than this for the site: don't try the offline copy
const isQuota = (err) => err?.name === 'QuotaExceededError' || /quota/i.test(String(err?.message || err || ''));
function memoryFlagged() {
  for (const s of [() => localStorage, () => sessionStorage]) {
    try {
      const at = Number(s().getItem(MEMORY_KEY));
      if (at && Date.now() - at < MEMORY_DAYS * 864e5) return true;
    } catch {}
  }
  return false;
}
function flagMemory() {
  let saved = false;
  for (const s of [() => localStorage, () => sessionStorage]) {
    try {
      s().setItem(MEMORY_KEY, String(Date.now()));
      saved = true;
    } catch {}
  }
  return saved;
}
async function lowOnSpace() {
  try {
    const { quota, usage } = (await navigator.storage?.estimate?.()) || {};
    return quota > 0 && quota - (usage || 0) < LOW_SPACE;
  } catch {
    return false;
  }
}

/*
 * Some iPads (often ones with Screen Time web filters) never get a live connection to Firestore: nothing
 * arrives from the other devices, with no error. If nothing has come from the server 15 seconds after
 * loading while online, restart using long polling, a plainer connection that gets through. If even that
 * hears nothing, report it (store.disconnected and a 'sync-offline' event) so the app can say so.
 */
const POLL_KEY = 'stickerBoard.firestoreLongPolling';
const POLL_DAYS = 14;
const POLL_TRIED = 'stickerBoard.firestoreLongPollingTried';
function pollFlagged() {
  try {
    const at = Number(localStorage.getItem(POLL_KEY));
    return !!at && Date.now() - at < POLL_DAYS * 864e5;
  } catch {
    return false;
  }
}

export async function createCloudStore(config, familyId) {
  const inMemory = memoryFlagged() || (await lowOnSpace());
  const longPoll = pollFlagged();
  let heardServer = false;
  const heard = (snap) => {
    if (snap?.metadata && !snap.metadata.fromCache) heardServer = true;
  };
  let checking = false;
  function checkConnection() {
    if (checking) return;
    checking = true;
    setTimeout(() => {
      if (heardServer || !navigator.onLine) return;
      let tried = false;
      try {
        tried = !!sessionStorage.getItem(POLL_TRIED);
      } catch {}
      if (!longPoll && !tried) {
        try {
          localStorage.setItem(POLL_KEY, String(Date.now()));
          sessionStorage.setItem(POLL_TRIED, '1');
          console.warn('No live connection to Firestore; restarting with long polling');
          location.reload();
          return;
        } catch {}
      }
      store.disconnected = true;
      window.dispatchEvent(new CustomEvent('sync-offline'));
    }, 15000);
  }
  let switching = false;
  const onBroken = (err) => {
    if (isQuota(err) && !inMemory) {
      // Out of space: restart with Firestore in memory (once).
      if (!switching && flagMemory()) {
        switching = true;
        console.warn('Storage is full; restarting with Firestore in memory');
        setTimeout(() => location.reload(), 300);
      }
      return;
    }
    if (isBroken(err)) recover(config.projectId);
  };
  window.addEventListener('error', (e) => onBroken(e.error || e.message));
  window.addEventListener('unhandledrejection', (e) => onBroken(e.reason));
  // Running fine for a minute: forget earlier recovery attempts.
  setTimeout(() => {
    try {
      sessionStorage.removeItem(RECOVER_KEY);
    } catch {}
  }, 60000);

  const [{ initializeApp }, A, F] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-auth.js`),
    import(`${SDK}/firebase-firestore.js`),
  ]);

  const app = initializeApp(config);
  const auth = A.getAuth(app);
  const db = F.initializeFirestore(app, {
    ignoreUndefinedProperties: true, // an empty field must never stop a save
    // Keeps a copy on the device so the board opens and works offline, then syncs later.
    // On an iPad that's out of storage space, keep it in memory instead (see MEMORY_KEY above).
    localCache: inMemory ? F.memoryLocalCache() : F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }),
    ...(longPoll ? { experimentalForceLongPolling: true } : {}),
  });
  if (longPoll) console.info('Firestore is using long polling on this device');
  const familyRef = F.doc(db, 'families', familyId);
  const liveDoc = (name) => F.doc(familyRef, 'live', name);

  const store = {
    name: 'synced',
    inMemory,
    longPoll,
    disconnected: false,

    auth: {
      /** Resolves with the signed-in user, or null. */
      ready: () =>
        new Promise((resolve) => {
          const stop = A.onAuthStateChanged(auth, (user) => {
            stop();
            resolve(user);
          });
        }),
      get user() {
        return auth.currentUser;
      },
      signIn: (email, password) => A.signInWithEmailAndPassword(auth, email.trim(), password),
      signOut: () => A.signOut(auth),
      sendReset: (email) => A.sendPasswordResetEmail(auth, email.trim()),
    },

    live: {
      shared: true,
      // Never throws: errors go to onError (or the returned promise), so a game can still start.
      watch(name, cb, onError) {
        checkConnection();
        try {
          return F.onSnapshot(
            liveDoc(name),
            (snap) => (heard(snap), cb(snap.exists() ? snap.data() : {})),
            (err) => (onBroken(err), onError?.(err))
          );
        } catch (err) {
          onBroken(err);
          setTimeout(() => onError?.(err), 0);
          return () => {};
        }
      },
      async update(name, fields) {
        try {
          return await F.setDoc(liveDoc(name), fields, { merge: true });
        } catch (err) {
          onBroken(err);
          throw err;
        }
      },
      async reset(name, rec) {
        try {
          return await F.setDoc(liveDoc(name), rec);
        } catch (err) {
          onBroken(err);
          throw err;
        }
      },
    },

    /** The Sticker Board's kids (name, emoji, color, fish…), to start the player list from. */
    async boardKids() {
      const snap = await F.getDoc(familyRef);
      return (snap.exists() && snap.data().kids) || [];
    },
  };
  return store;
}
