import { friendlyError } from './account-errors.js';
export { friendlyError } from './account-errors.js';
import { DATA_KEYS, SyncController, CloudConflict, readLocal, replaceLocal, validateCloudData, canonical } from './cloud-sync-core.js';

// Firebase web configuration is public. Firestore Security Rules enforce access.
export const firebaseConfig = {
  apiKey: 'AIzaSyDtKguhzfoGU12MENX7Zoin5guhvFjDCI4',
  authDomain: 'susysam-2ae6e.firebaseapp.com',
  projectId: 'susysam-2ae6e',
  storageBucket: 'susysam-2ae6e.firebasestorage.app',
  messagingSenderId: '557569738552',
  appId: '1:557569738552:web:c0b8f0d1ed7570991ea3cd'
};

export let app, auth, firestore;
let authApi, dbApi, controller, suppressChanges = false;
let firestoreImport = null;
const ownerKey = 'susysamCloudOwner';
const lastSyncedKey = uid => `susysamLastSynced:${uid}`;
const deletedKey = uid => `susysamCloudDeleted:${uid}`;
const state = { phase: 'loading', message: 'Connecting to account service…', user: null, available: false };
const listeners = new Set();
const notify = () => listeners.forEach(listener => listener({ ...state }));

function unpack(snapshot) {
  if (!snapshot.exists()) return null;
  const value = snapshot.data();
  if (value.schemaVersion !== 1 || typeof value.revision !== 'string') throw new Error('Cloud data has an unsupported format. Export your device data before changing the cloud setup.');
  if (value.mode !== undefined && !['cloud', 'device'].includes(value.mode)) throw new Error('Cloud saving mode has an unsupported format.');
  return { data: validateCloudData(value.data), revision: value.revision, mode: value.mode || 'cloud' };
}

function assertUser(uid) {
  if (auth.currentUser?.uid !== uid) throw new Error('The signed-in account changed. Please retry.');
}

window.siteCloud = {
  get state() { return { ...state }; },
  subscribe(listener) { listeners.add(listener); listener({ ...state }); return () => listeners.delete(listener); },
  async login(email, password) {
    if (!state.available) throw new Error('Account service is unavailable. Retry when you are online.');
    await authApi.signInWithEmailAndPassword(auth, email, password);
  },
  async signup(email, password) {
    if (!state.available) throw new Error('Account service is unavailable. Retry when you are online.');
    if (password.length < 8) throw new Error('Use at least 8 characters for your password.');
    await authApi.createUserWithEmailAndPassword(auth, email, password);
  },
  async logout() {
    if (!auth) return;
    await authApi.signOut(auth);
  },
  async resetPassword(email) {
    if (!state.available) throw new Error('Account service is unavailable.');
    await authApi.sendPasswordResetEmail(auth, email);
  },
  async retry() {
    if (!state.available) return location.reload();
    if (auth.currentUser) await connectAccount(auth.currentUser.uid);
  },
  async useCloud() { await controller?.chooseCloud(); },
  async useDevice() { await controller?.chooseLocal(); },
  async selectCloud() { await controller?.selectMode('cloud'); },
  async selectDevice() { await controller?.selectMode('device'); },
  async syncNow() { await controller?.save(); },
  async beforeDeleteAll() {
    if (state.phase === 'loading' && !state.available) throw new Error('Wait for the account check to finish before deleting all data.');
    if (state.user && (!controller || (controller.mode === null && state.phase !== 'choice'))) {
      throw new Error('The account saving mode is not ready. Retry the connection before deleting all data.');
    }
    if (state.user) await controller.clearCloudAndDevice();
  }
};
window.dispatchEvent(new Event('site-cloud-ready'));

// Each Firebase module is a separate download. Only the app and auth modules load for every visitor.
function loadModules(urls, message, ms = 12000) {
  let timeout;
  return Promise.race([
    Promise.all(urls.map(url => import(url))),
    new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error(message)), ms); })
  ]).finally(() => clearTimeout(timeout));
}

// Firestore is the largest module and is only needed when an account is signed in.
function ensureFirestore() {
  if (dbApi) return Promise.resolve(dbApi);
  if (!firestoreImport) {
    firestoreImport = loadModules(
      ['https://www.gstatic.com/firebasejs/13.1.0/firebase-firestore.js'],
      'Account service could not load. You can keep using this device; retry when online.'
    ).then(([loaded]) => {
      dbApi = loaded;
      firestore = dbApi.initializeFirestore(app, { localCache: dbApi.memoryLocalCache() });
      return dbApi;
    }).catch(() => {
      firestoreImport = null;
      throw new Error('Account service could not load. You can keep using this device; retry when online.');
    });
  }
  return firestoreImport;
}

async function connectAccount(uid) {
  try {
    await ensureFirestore();
  } catch (error) {
    if (auth.currentUser?.uid !== uid) return;
    Object.assign(state, { phase: 'error', message: friendlyError(error) });
    notify();
    return;
  }
  if (auth.currentUser?.uid !== uid) return;
  await ensureController().connect(uid);
}

function ensureController() {
  if (controller) return controller;
  controller = new SyncController({
    readLocal: () => readLocal(window.siteStorage),
    writeLocal(data) {
      suppressChanges = true;
      try { replaceLocal(window.siteStorage, data); }
      finally { suppressChanges = false; }
      // Existing page listeners redraw from local storage; no storage system is replaced.
      window.dispatchEvent(new StorageEvent('storage', { key: null }));
    },
    getOwner: () => window.siteStorage.getItem(ownerKey),
    setOwner: uid => window.siteStorage.setItem(ownerKey, uid),
    getLastSynced(uid) {
      try {
        const saved = localStorage.getItem(lastSyncedKey(uid));
        return saved ? validateCloudData(JSON.parse(saved)) : null;
      } catch { return null; }
    },
    setLastSynced(uid, data) {
      try { localStorage.setItem(lastSyncedKey(uid), canonical(data)); }
      catch { /* Sync still works; ambiguous future differences will ask before replacing data. */ }
    },
    getDeletionMarker(uid) {
      try { return localStorage.getItem(deletedKey(uid)) === 'true'; }
      catch { return false; }
    },
    setDeletionMarker(uid, deleted) {
      try { localStorage.setItem(deletedKey(uid), String(deleted)); }
      catch { /* A missing marker causes a conflict instead of an automatic overwrite. */ }
    },
    async readCloud(uid) {
      assertUser(uid);
      return unpack(await dbApi.getDocFromServer(dbApi.doc(firestore, 'users', uid, 'data', 'settings')));
    },
    async writeCloud(uid, data, expectedRevision) {
      validateCloudData(data);
      assertUser(uid);
      const reference = dbApi.doc(firestore, 'users', uid, 'data', 'settings');
      const revision = crypto.randomUUID();
      await dbApi.runTransaction(firestore, async transaction => {
        const current = unpack(await transaction.get(reference));
        assertUser(uid);
        if (expectedRevision !== undefined && (current?.revision ?? null) !== expectedRevision) throw new CloudConflict(current);
        transaction.set(reference, { schemaVersion: 1, mode: 'cloud', data, revision, updatedAt: dbApi.serverTimestamp() });
      }, { maxAttempts: 3 });
      return { data, revision, mode: 'cloud' };
    },
    async writeMode(uid, mode, expectedRevision) {
      assertUser(uid);
      const reference = dbApi.doc(firestore, 'users', uid, 'data', 'settings');
      const revision = crypto.randomUUID();
      let data;
      await dbApi.runTransaction(firestore, async transaction => {
        const current = unpack(await transaction.get(reference));
        assertUser(uid);
        if ((current?.revision ?? null) !== expectedRevision) throw new CloudConflict(current);
        data = current?.data ?? {};
        transaction.set(reference, { schemaVersion: 1, mode, data, revision, updatedAt: dbApi.serverTimestamp() });
      }, { maxAttempts: 3 });
      return { data, revision, mode };
    },
    async clearCloud(uid, mode) {
      assertUser(uid);
      const reference = dbApi.doc(firestore, 'users', uid, 'data', 'settings');
      const revision = crypto.randomUUID();
      let effectiveMode = mode || 'cloud';
      await dbApi.runTransaction(firestore, async transaction => {
        const current = unpack(await transaction.get(reference));
        assertUser(uid);
        effectiveMode = current?.mode || effectiveMode;
        transaction.set(reference, { schemaVersion: 1, mode: effectiveMode, data: {}, revision, updatedAt: dbApi.serverTimestamp() });
      }, { maxAttempts: 3 });
      return { data: {}, revision, mode: effectiveMode };
    },
    errorMessage: friendlyError,
    status(update) { Object.assign(state, update); notify(); }
  });

  // Extend the existing storage wrapper, preserving its return values and fallback behavior.
  for (const method of ['setItem', 'removeItem']) {
    const original = window.siteStorage[method].bind(window.siteStorage);
    window.siteStorage[method] = (...args) => {
      const result = original(...args);
      if (!suppressChanges && DATA_KEYS.includes(args[0])) controller.changed();
      return result;
    };
  }
  window.addEventListener('storage', event => {
    if (event.key === null || DATA_KEYS.includes(event.key)) controller.changed();
  });
  window.addEventListener('online', () => { if (auth.currentUser && !controller.pending && !controller.timer) void connectAccount(auth.currentUser.uid); });
  let lastFocusCheck = Date.now();
  window.addEventListener('focus', () => {
    if (auth.currentUser && !controller.pending && !controller.timer && Date.now() - lastFocusCheck > 30000) {
      lastFocusCheck = Date.now();
      void connectAccount(auth.currentUser.uid);
    }
  });
  return controller;
}

async function initialize() {
  try {
    const modules = await loadModules([
      'https://www.gstatic.com/firebasejs/13.1.0/firebase-app.js',
      'https://www.gstatic.com/firebasejs/13.1.0/firebase-auth.js'
    ], 'Account service could not load. You can keep using this device; retry when online.');
    authApi = modules[1];
    app = modules[0].initializeApp(firebaseConfig);
    auth = authApi.getAuth(app);
    await authApi.setPersistence(auth, authApi.browserLocalPersistence);
    authApi.onAuthStateChanged(auth, user => {
      state.available = true;
      state.user = user ? { uid: user.uid, email: user.email } : null;
      if (user) void connectAccount(user.uid);
      else if (controller) controller.disconnect();
      else {
        Object.assign(state, { phase: 'local', message: 'Sign in to enable cloud saving.' });
        notify();
      }
    }, error => {
      controller?.disconnect();
      state.user = null;
      state.available = false;
      Object.assign(state, { phase: 'error', message: friendlyError(error) });
      notify();
    });
  } catch (error) {
    state.available = false;
    Object.assign(state, { phase: 'error', message: friendlyError(error) });
    notify();
  }
}
void initialize();
