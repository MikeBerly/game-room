/*
 * cloud.js — the Game Room's synced storage (Cloud Firestore + email/password sign-in).
 * Used only through store.js. Same Firebase project and sign-in as the Sticker Board.
 *
 * Firestore layout (read/write only what's listed):
 *   families/{FAMILY_ID}                   the Sticker Board's document: only READ, to start the player list
 *   families/{FAMILY_ID}/live/gameclub     { id }: which Game Club is the family's
 *   families/{FAMILY_ID}/live/{name}       where the games' records were before the Game Club (copied once)
 *   clubs/{clubId}                         { members: { [deviceUid]: { name, players: [playerId], at } } }
 *                                          friends' devices a grown-up approved (only the family can change it)
 *   clubs/{clubId}/live/{name}             the games' shared records: the player list, progress backups,
 *                                          playing together. Family and approved devices.
 *   clubs/{clubId}/requests/{deviceUid}    a friend's device asking to join: { name, avatar, color, playerId,
 *                                          status: waiting | approved | declined, at }
 *
 * Family devices sign in with the family's email and password. A friend's device signs in anonymously
 * (no email or password): that alone gets it nothing; the rules (firestore.rules, kept off GitHub) only let
 * it ask to join, and then use the club once a grown-up approves it.
 * Until the rules for clubs are published, family devices keep using families/{FAMILY_ID}/live as before.
 *
 * The start-up safeguards below (broken offline cache, full iPad, no live connection) are the same as
 * the Sticker Board's firebase-store.js.
 *
 * Live play shares the free plan's 50,000 reads a day with the Sticker Board, and every change to a record
 * costs a read on each device watching it. So each device keeps a rough count of what its live records cost
 * today (Firebase's day: midnight to midnight Pacific). Past SLOW_AT, fast games share less often
 * (live.pace() is 'slow'); past REST_AT, playing together rests until tomorrow ('rest'). Games on your own,
 * and progress backups, keep working.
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
// Deletes this device's Firestore copy (everything is safe on the server; it downloads again).
async function clearFirestoreCache(projectId) {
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
  if (tries === 1) await clearFirestoreCache(projectId);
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
// Only this iPad's storage. Running out of the day's free Firebase reads is also "Quota exceeded", but with
// the code resource-exhausted: that's the server, and the device itself is fine.
const isQuota = (err) =>
  err?.code !== 'resource-exhausted' && (err?.name === 'QuotaExceededError' || /quota/i.test(String(err?.message || err || '')));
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
const MEMORY_TRIED = 'stickerBoard.firestoreMemoryTried';
function pollFlagged() {
  try {
    const at = Number(localStorage.getItem(POLL_KEY));
    return !!at && Date.now() - at < POLL_DAYS * 864e5;
  } catch {
    return false;
  }
}

/*
 * Once, with this version: older versions mistook the day's free reads running out for this iPad being full
 * (and so ran Firestore in memory) or for a blocked connection (and so switched to long polling). Both were
 * set when the reads ran out, so start fresh. Real problems set them again within seconds.
 */
const FIX_ONCE_KEY = 'stickerBoard.gameRoom.fix2';
function fixOnce() {
  try {
    if (localStorage.getItem(FIX_ONCE_KEY)) return;
    localStorage.removeItem(MEMORY_KEY);
    localStorage.removeItem(POLL_KEY);
    localStorage.setItem(FIX_ONCE_KEY, String(Date.now()));
  } catch {}
  try {
    sessionStorage.removeItem(MEMORY_KEY);
  } catch {}
}

/*
 * About how many reads live play cost this device today: { day: 'YYYY-MM-DD' (Pacific), n }. Counted where
 * they happen (each change arriving from the server, each record first watched, each change this device
 * makes to a record it's watching) and saved every few seconds.
 */
const USE_KEY = 'stickerBoard.gameRoom.liveUse';
const SLOW_AT = 6000;
const REST_AT = 10000;
const firebaseDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
function liveUse() {
  let unsaved = 0;
  let pace = null;
  const saved = () => {
    try {
      const u = JSON.parse(localStorage.getItem(USE_KEY));
      return u?.day === firebaseDay() ? u : { day: firebaseDay(), n: 0 };
    } catch {
      return { day: firebaseDay(), n: 0 };
    }
  };
  let use = saved();
  const save = () => {
    if (!unsaved) return;
    const u = saved(); // other tabs may have added to it
    use = { day: u.day, n: u.n + unsaved };
    unsaved = 0;
    try {
      localStorage.setItem(USE_KEY, JSON.stringify(use));
    } catch {}
  };
  setInterval(save, 5000);
  document.addEventListener('visibilitychange', () => document.hidden && save());
  window.addEventListener('pagehide', save);
  const paceOf = (n) => (n >= REST_AT ? 'rest' : n >= SLOW_AT ? 'slow' : 'normal');
  const today = () => {
    if (use.day !== firebaseDay()) {
      use = { day: firebaseDay(), n: 0 }; // a new day
      unsaved = 0;
    }
    return use.n + unsaved;
  };
  return {
    add(n = 1) {
      today();
      unsaved += n;
      const p = paceOf(use.n + unsaved);
      if (p !== pace) {
        if (pace) console.info('Playing together is now', p, `(about ${use.n + unsaved} reads today)`);
        pace = p;
        save();
        window.dispatchEvent(new CustomEvent('live-pace', { detail: p }));
      }
    },
    today,
    pace: () => paceOf(today()),
  };
}

export async function createCloudStore(config, familyId) {
  fixOnce();
  const use = liveUse();
  const inMemory = memoryFlagged() || (await lowOnSpace());
  const longPoll = pollFlagged();
  let heardServer = false;
  const status = { step: 'starting', error: '' }; // shown on the Connecting screen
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
      // Still nothing: this iPad's saved copy may be jammed (or held by another copy of the app that's
      // asleep), so try once more without it, in memory. Everything still syncs; it just isn't kept offline.
      let triedMemory = false;
      try {
        triedMemory = !!sessionStorage.getItem(MEMORY_TRIED);
      } catch {}
      if (!inMemory && !triedMemory) {
        try {
          sessionStorage.setItem(MEMORY_TRIED, '1');
        } catch {}
        if (flagMemory()) {
          console.warn('Still no live connection to Firestore; restarting in memory');
          location.reload();
          return;
        }
      }
      store.disconnected = true;
      window.dispatchEvent(new CustomEvent('sync-offline'));
    }, 15000);
  }
  let switching = false;
  const onBroken = (err) => {
    // The server answered, it just said no: the connection itself works.
    if (/resource-exhausted|permission-denied/.test(String(err?.code || ''))) heardServer = true;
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
  let base = familyRef; // where the live records are: the family's (before the Game Club) or the club's
  const liveDoc = (name) => F.doc(base, 'live', name);
  const clubRef = (id) => F.doc(db, 'clubs', id);
  const requestRef = (id, uid) => F.doc(db, 'clubs', id, 'requests', uid);
  const watching = new Map(); // live record name -> how many watches this device has on it
  const randomId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');

  // The games' records from before the Game Club, copied into it once (never over anything already there).
  async function copyFromFamily(id) {
    const players = await F.getDoc(F.doc(familyRef, 'live', 'players'));
    const ids = Object.keys((players.exists() && players.data().list) || {});
    const names = ['players', 'jarbest', 'towerbest', 'simonbest', ...ids.flatMap((p) => [`roll-${p}`, `hop-${p}`, `tank-${p}`])];
    for (const name of names) {
      const src = await F.getDoc(F.doc(familyRef, 'live', name));
      if (!src.exists()) continue;
      const dst = F.doc(clubRef(id), 'live', name);
      if (!(await F.getDoc(dst)).exists()) await F.setDoc(dst, src.data());
    }
  }

  const store = {
    name: 'synced',
    inMemory,
    longPoll,
    disconnected: false,

    /** For the Connecting screen: what start-up is waiting for. */
    connection: () => ({ ...status, online: navigator.onLine, heardServer, longPoll, inMemory }),
    /** Clears this device's Firestore copy and restarts (the records are safe on the server). */
    async resetConnection() {
      await F.terminate(db).catch(() => {}); // let go of the saved copy first, so it can be deleted
      await clearFirestoreCache(config.projectId);
      location.reload();
    },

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
      /** A friend's device: signs in with no email or password (gets nothing until a grown-up approves it). */
      joinAsGuest: () => A.signInAnonymously(auth),
    },

    /** The Game Club: where the games' records live, and which friends' devices may use them. */
    club: {
      id: null,
      /** Use this club for the live records. */
      open(id) {
        this.id = id;
        base = clubRef(id);
      },
      /** Family devices: find (or make) the family's club, copy the old records in once, and use it.
       *  Throws if clubs aren't allowed yet (rules not published); the family's own records stay in use then. */
      async openFamily() {
        // Start the 15-second check now: an iPad whose connection is blocked then switches to long polling.
        checkConnection();
        const ptr = F.doc(familyRef, 'live', 'gameclub');
        status.step = 'checking this device';
        // Opened here before: use this device's saved copy, so a slow or blocked connection can't hold up
        // the start (the club never changes once made, and its old records were copied in back then).
        try {
          const saved = (await F.getDocFromCache(ptr)).data()?.id;
          if (saved) {
            this.open(saved);
            return saved;
          }
        } catch {
          // not saved on this device yet: ask the server below
        }
        status.step = 'asking for the club';
        const got = await F.getDoc(ptr).catch((err) => {
          status.error = String(err?.code || err?.message || err);
          throw err;
        });
        heard(got);
        let id = got.data()?.id;
        if (!id) {
          status.step = 'making the club';
          id = await F.runTransaction(db, async (t) => {
            const cur = await t.get(ptr);
            if (cur.data()?.id) return cur.data().id;
            const fresh = 'c' + randomId();
            t.set(clubRef(fresh), { members: {}, at: Date.now() });
            t.set(ptr, { id: fresh, at: Date.now() });
            return fresh;
          });
        }
        status.step = 'opening the club';
        const club = await F.getDoc(clubRef(id));
        heard(club);
        if (!club.data()?.copiedAt) {
          status.step = 'copying old records';
          await copyFromFamily(id);
          await F.setDoc(clubRef(id), { copiedAt: Date.now() }, { merge: true });
        }
        this.open(id);
        return id;
      },
      /** The club's document ({ members }), now and whenever it changes. */
      watch(cb, onError) {
        return F.onSnapshot(clubRef(this.id), (s) => cb(s.exists() ? s.data() : null), (err) => onError?.(err));
      },
      /** Family: friends' devices asking to join. cb([{ uid, name, avatar, color, playerId, status, at }]) */
      watchRequests(cb, onError) {
        return F.onSnapshot(
          F.collection(clubRef(this.id), 'requests'),
          (q) => cb(q.docs.map((d) => ({ uid: d.id, ...d.data() }))),
          (err) => onError?.(err)
        );
      },
      /** Family: let a device in, with its player. */
      async approve(r) {
        const b = F.writeBatch(db);
        b.update(clubRef(this.id), { [`members.${r.uid}`]: { name: r.name, players: [r.playerId], at: Date.now() } });
        b.set(requestRef(this.id, r.uid), { status: 'approved' }, { merge: true });
        await b.commit();
      },
      decline(r) {
        return F.setDoc(requestRef(this.id, r.uid), { status: 'declined' }, { merge: true });
      },
      /** Family: stop a device from using the club. */
      async removeMember(uid) {
        const b = F.writeBatch(db);
        b.update(clubRef(this.id), { [`members.${uid}`]: F.deleteField() });
        b.delete(requestRef(this.id, uid));
        await b.commit();
      },
      /** A friend's device: ask to join club `id`. */
      requestJoin(id, info) {
        return F.setDoc(requestRef(id, auth.currentUser.uid), { ...info, status: 'waiting', at: Date.now() });
      },
      /** A friend's device: its own request, now and whenever it changes (null once removed). */
      watchMyRequest(id, cb, onError) {
        return F.onSnapshot(requestRef(id, auth.currentUser.uid), (s) => cb(s.exists() ? s.data() : null), (err) => onError?.(err));
      },
      cancelMyRequest(id) {
        return F.deleteDoc(requestRef(id, auth.currentUser.uid));
      },
    },

    live: {
      shared: true,
      /** 'normal', 'slow' (share less often) or 'rest' (no playing together until tomorrow). See USE_KEY. */
      pace: () => use.pace(),
      /** About how many reads live play has cost this device today. */
      usedToday: () => use.today(),
      // Never throws: errors go to onError (or the returned promise), so a game can still start.
      watch(name, cb, onError) {
        checkConnection();
        watching.set(name, (watching.get(name) || 0) + 1);
        let stopped = false;
        const stop = () => {
          if (stopped) return;
          stopped = true;
          watching.set(name, watching.get(name) - 1);
          unwatch();
        };
        let unwatch = () => {};
        try {
          use.add(); // starting to watch
          let first = true;
          unwatch = F.onSnapshot(
            liveDoc(name),
            (snap) => {
              heard(snap);
              if (!snap.metadata.fromCache && !snap.metadata.hasPendingWrites) {
                if (first) first = false;
                else use.add(); // a change from the server
              }
              cb(snap.exists() ? snap.data() : {});
            },
            (err) => (onBroken(err), onError?.(err))
          );
          return stop;
        } catch (err) {
          onBroken(err);
          setTimeout(() => onError?.(err), 0);
          return stop;
        }
      },
      async update(name, fields) {
        if (watching.get(name)) use.add(); // the change comes back to this device's own watch
        try {
          return await F.setDoc(liveDoc(name), fields, { merge: true });
        } catch (err) {
          onBroken(err);
          throw err;
        }
      },
      async reset(name, rec) {
        if (watching.get(name)) use.add();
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
