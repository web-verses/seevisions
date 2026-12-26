/* ==========================================================================
   VESPERA PLATFORM — ACCOUNT & CLOUD SYNC SERVICE
   Manages optional Google Sign-In via Firebase Auth and per-user Firestore
   sync for profiles, My List bookmarks, preferences, checkpoints, and endings.
   Falls back seamlessly to browser localStorage when signed out.
   ========================================================================== */

const SAVE_PREFIX = 'vespera_save_';
const ENDINGS_PREFIX = 'vespera_endings_';
const SETTINGS_KEY = 'vespera_settings';

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write'
};

export function sanitizeId(id, fallback = 'unknown') {
  const cleaned = String(id || fallback).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || fallback;
}

export function toTimestampMs(val) {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim()) {
    const asNum = Number(val);
    if (Number.isFinite(asNum)) return asNum;
    const parsed = Date.parse(val);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function buildSavePayload(uid, storyId, saveData = {}) {
  const safeUid = sanitizeId(uid);
  const safeStoryId = sanitizeId(storyId);
  const visitedRaw = Array.isArray(saveData.visitedScenes) ? saveData.visitedScenes : [];
  const visitedUnique = [];
  visitedRaw.forEach((entry) => {
    const id = sanitizeId(entry, '');
    if (id && !visitedUnique.includes(id) && visitedUnique.length < 120) {
      visitedUnique.push(id);
    }
  });

  const historyRaw = Array.isArray(saveData.history) ? saveData.history : [];
  const trimmedHistory = historyRaw.slice(-100).map((item) => ({
    kind: String(item?.kind || 'line').slice(0, 24),
    sceneId: item?.sceneId ? String(item.sceneId).slice(0, 128) : '',
    lineIndex: Number.isInteger(item?.lineIndex) ? Math.max(0, item.lineIndex) : 0,
    lineType: item?.lineType ? String(item.lineType).slice(0, 24) : '',
    speaker: item?.speaker ? String(item.speaker).slice(0, 80) : '',
    title: item?.title ? String(item.title).slice(0, 160) : '',
    label: item?.label ? String(item.label).slice(0, 200) : '',
    text: item?.text ? String(item.text).slice(0, 600) : ''
  }));

  const rawFlags = saveData.flags && typeof saveData.flags === 'object' ? saveData.flags : {};
  const flags = {};
  Object.entries(rawFlags).slice(0, 200).forEach(([k, v]) => {
    const key = String(k).slice(0, 128);
    if (typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string') {
      flags[key] = typeof v === 'string' ? v.slice(0, 240) : v;
    }
  });

  const rawModules = saveData.modules && typeof saveData.modules === 'object' ? saveData.modules : {};
  const modules = {};
  Object.entries(rawModules).slice(0, 16).forEach(([k, v]) => {
    if (v && typeof v === 'object') {
      modules[String(k).slice(0, 64)] = JSON.parse(JSON.stringify(v));
    }
  });

  const rawLineIndex = Number.isInteger(saveData.lineIndex) ? saveData.lineIndex : 0;

  return {
    userId: safeUid,
    storyId: safeStoryId,
    storyTitle: String(saveData.storyTitle || '').slice(0, 160),
    sceneTitle: String(saveData.sceneTitle || '').slice(0, 160),
    currentSceneId: sanitizeId(saveData.currentSceneId || 'start', 'start'),
    lineIndex: Math.max(0, Math.min(500, rawLineIndex)),
    flags,
    visitedScenes: visitedUnique,
    history: trimmedHistory,
    modules
  };
}

class AccountServiceClass {
  constructor() {
    this.sdk = null;
    this.app = null;
    this.auth = null;
    this.db = null;
    this.googleProvider = null;

    this.available = false;
    this.authReady = false;
    this.user = null;
    this.profile = null;
    this.savesByStory = {};
    this.endingsByStory = {};
    this.preferences = null;

    this.knownDocs = {
      profile: false,
      privateAccount: false,
      preferences: false,
      saves: new Set(),
      endings: new Set()
    };

    this.listeners = new Set();
    this.initPromise = null;
    this.signInPromise = null;
    this.syncPromise = null;
    this.syncedUid = null;
    this.pendingSaveTimers = new Map();
    this.pendingSavePayloads = new Map();
    this.lastSyncedSaveHash = new Map();
    this.lastError = '';
  }

  getState() {
    return {
      available: this.available,
      authReady: this.authReady,
      user: this.user,
      profile: this.profile,
      savesByStory: { ...this.savesByStory },
      endingsByStory: { ...this.endingsByStory },
      preferences: this.preferences,
      lastError: this.lastError
    };
  }

  onChange(listener) {
    if (typeof listener !== 'function') return () => {};
    this.listeners.add(listener);
    listener(this.getState());
    return () => this.listeners.delete(listener);
  }

  notify() {
    const snapshot = this.getState();
    this.listeners.forEach((fn) => {
      try {
        fn(snapshot);
      } catch (err) {
        console.error(err);
      }
    });
  }

  handleFirestoreError(error, operationType, path) {
    const user = this.auth?.currentUser;
    const errInfo = {
      error: error instanceof Error ? error.message : String(error),
      authInfo: {
        userId: user?.uid || null,
        email: user?.email || null,
        emailVerified: user?.emailVerified ?? null,
        isAnonymous: user?.isAnonymous ?? null,
        tenantId: user?.tenantId || null,
        providerInfo: Array.isArray(user?.providerData)
          ? user.providerData.map((p) => ({ providerId: p.providerId, email: p.email }))
          : []
      },
      operationType,
      path
    };
    console.error('Firestore Error: ', JSON.stringify(errInfo));
    throw new Error(JSON.stringify(errInfo));
  }

  async init() {
    if (this.initPromise) return this.initPromise;
    if (typeof window === 'undefined' || typeof fetch !== 'function') {
      this.authReady = true;
      return this.getState();
    }

    this.initPromise = this._boot();
    return this.initPromise;
  }

  async waitForInitialSync(timeoutMs = 1500) {
    this.init();
    if (this.authReady) return this.getState();

    return new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        unsubscribe();
        resolve(this.getState());
      };

      const timer = setTimeout(done, timeoutMs);
      const unsubscribe = this.onChange((state) => {
        if (state.authReady) {
          done();
        }
      });
    });
  }

  async _boot() {
    try {
      const configUrl = new URL('../../firebase-applet-config.json', import.meta.url).href;
      const cfgResp = await fetch(configUrl, { cache: 'no-store' });
      if (!cfgResp.ok) {
        this.available = false;
        this.lastError = `Could not load Firebase config (${cfgResp.status}). Ensure firebase-applet-config.json is deployed.`;
        this.authReady = true;
        this.notify();
        return this.getState();
      }

      const cfg = await cfgResp.json();
      if (!cfg || !cfg.projectId || cfg.projectId === 'remixed-project-id' || !cfg.apiKey) {
        this.available = false;
        this.lastError = 'Firebase config is missing projectId or apiKey.';
        this.authReady = true;
        this.notify();
        return this.getState();
      }

      const [appMod, authMod, fsMod] = await Promise.all([
        import('https://www.gstatic.com/firebasejs/11.4.0/firebase-app.js'),
        import('https://www.gstatic.com/firebasejs/11.4.0/firebase-auth.js'),
        import('https://www.gstatic.com/firebasejs/11.4.0/firebase-firestore.js')
      ]);

      this.sdk = { appMod, authMod, fsMod };
      this.app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(cfg);
      this.auth = authMod.getAuth(this.app);
      this.googleProvider = new authMod.GoogleAuthProvider();
      this.googleProvider.setCustomParameters({ prompt: 'select_account' });
      try {
        this.db = cfg.firestoreDatabaseId
          ? fsMod.initializeFirestore(
              this.app,
              { experimentalForceLongPolling: true },
              cfg.firestoreDatabaseId
            )
          : fsMod.initializeFirestore(this.app, { experimentalForceLongPolling: true });
      } catch (_initErr) {
        this.db = cfg.firestoreDatabaseId
          ? fsMod.getFirestore(this.app, cfg.firestoreDatabaseId)
          : fsMod.getFirestore(this.app);
      }
      this.available = true;

      this.testConnection();
      this.bindPageFlush();

      authMod.onAuthStateChanged(this.auth, async (firebaseUser) => {
        this.user = firebaseUser || null;
        this.lastError = '';

        if (!this.user) {
          this.syncedUid = null;
          this.syncPromise = null;
          this.resetCloudCache();
          this.authReady = true;
          this.notify();
          return;
        }

        try {
          await this._runUserSync(this.user);
        } catch (err) {
          console.error('Account sync error:', err);
        } finally {
          this.authReady = true;
          this.notify();
        }
      });
    } catch (err) {
      console.warn('Cloud accounts unavailable, continuing in local mode:', err);
      this.available = false;
      this.authReady = true;
      this.notify();
    }

    return this.getState();
  }

  async _runUserSync(user) {
    if (!user || !user.uid) return;
    if (this.syncedUid === user.uid && this.knownDocs.profile) return;
    if (this.syncPromise) return this.syncPromise;

    this.syncPromise = (async () => {
      await this.syncAllForUser(user);
      this.syncedUid = user.uid;
    })();

    try {
      await this.syncPromise;
    } finally {
      this.syncPromise = null;
    }
  }

  async testConnection() {
    if (!this.db || !this.sdk) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    const { doc, getDocFromServer } = this.sdk.fsMod;
    const checkOnce = () => getDocFromServer(doc(this.db, 'test', 'connection'));
    try {
      await checkOnce();
    } catch (error) {
      if (error instanceof Error && error.message.includes('the client is offline')) {
        await new Promise((resolve) => setTimeout(resolve, 750));
        try {
          await checkOnce();
        } catch (retryError) {
          if (retryError instanceof Error && retryError.message.includes('the client is offline')) {
            console.error('Please check your Firebase configuration.');
          }
        }
      }
    }
  }

  resetCloudCache() {
    this.profile = null;
    this.savesByStory = {};
    this.endingsByStory = {};
    this.preferences = null;
    this.knownDocs.profile = false;
    this.knownDocs.privateAccount = false;
    this.knownDocs.preferences = false;
    this.knownDocs.saves.clear();
    this.knownDocs.endings.clear();
    this.lastSyncedSaveHash.clear();
  }

  bindPageFlush() {
    if (typeof window === 'undefined') return;
    window.addEventListener('pagehide', () => {
      this.flushPendingSaves();
    });
  }

  async signInWithGoogle() {
    if (this.signInPromise) return this.signInPromise;

    this.signInPromise = (async () => {
      await this.init();
      if (!this.available || !this.auth || !this.sdk) {
        throw new Error(this.lastError || 'Account sign-in is currently unavailable.');
      }
      this.lastError = '';
      try {
        const result = await this.sdk.authMod.signInWithPopup(this.auth, this.googleProvider);
        if (result?.user) {
          this.user = result.user;
          try {
            await this._runUserSync(result.user);
          } catch (syncErr) {
            console.error('Account sync error:', syncErr);
          }
          this.authReady = true;
          this.notify();
        }
        return result.user;
      } catch (error) {
        if (error?.code === 'auth/popup-closed-by-user' || error?.code === 'auth/cancelled-popup-request') {
          return null;
        }
        const code = error?.code || 'auth/unknown';
        const projectHint = this.app?.options?.projectId ? ` (project: ${this.app.options.projectId})` : '';
        const friendlyMessage = code === 'auth/popup-blocked'
          ? 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.'
          : code === 'auth/unauthorized-domain'
            ? `Domain "${window.location.hostname}" is not authorized in Firebase Auth${projectHint}. Add it in Firebase Console -> Authentication -> Settings -> Authorized domains.`
            : code === 'auth/operation-not-allowed'
              ? 'Google sign-in is not enabled in Firebase Authentication yet.'
              : `Google sign-in could not complete (${code}). Please allow popups/cookies and try again.`;
        console.warn('Google sign-in error:', code, error?.message);
        this.lastError = friendlyMessage;
        this.notify();
        throw new Error(friendlyMessage);
      }
    })();

    try {
      return await this.signInPromise;
    } finally {
      this.signInPromise = null;
    }
  }

  async signOutUser() {
    this.flushPendingSaves();
    if (!this.auth || !this.sdk) return;
    await this.sdk.authMod.signOut(this.auth);
  }

  async syncAllForUser(user) {
    if (!user || !user.uid || !this.db || !this.sdk) return;
    await this.ensureUserProfile(user);
    await Promise.all([
      this.syncPrivateInfo(user),
      this.syncPreferences(user),
      this.syncSaves(user),
      this.syncEndings(user)
    ]);
  }

  async ensureUserProfile(user) {
    const { doc, getDoc, setDoc, serverTimestamp } = this.sdk.fsMod;
    const uid = sanitizeId(user.uid);
    const profilePath = `users/${uid}`;
    const ref = doc(this.db, 'users', uid);

    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        this.knownDocs.profile = true;
        this.profile = snap.data();
        return this.profile;
      }

      const displayName = String(user.displayName || user.email?.split('@')[0] || 'Traveler')
        .trim()
        .slice(0, 80) || 'Traveler';
      const avatarUrl = String(user.photoURL || '').slice(0, 500);

      const newProfile = {
        uid,
        displayName,
        avatarUrl,
        wishlistStoryIds: [],
        favoriteGenres: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      await setDoc(ref, newProfile);
      this.knownDocs.profile = true;
      this.profile = {
        uid,
        displayName,
        avatarUrl,
        wishlistStoryIds: [],
        favoriteGenres: []
      };
      return this.profile;
    } catch (error) {
      this.handleFirestoreError(error, OperationType.WRITE, profilePath);
    }
  }

  async syncPrivateInfo(user) {
    if (!user.email) return;
    const { doc, getDoc, setDoc, updateDoc, serverTimestamp } = this.sdk.fsMod;
    const uid = sanitizeId(user.uid);
    const path = `users/${uid}/private/account`;
    const ref = doc(this.db, 'users', uid, 'private', 'account');

    try {
      const snap = await getDoc(ref);
      const email = String(user.email).slice(0, 254);
      if (!snap.exists()) {
        await setDoc(ref, {
          uid,
          email,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        this.knownDocs.privateAccount = true;
      } else {
        this.knownDocs.privateAccount = true;
        if (snap.data()?.email !== email) {
          await updateDoc(ref, {
            email,
            updatedAt: serverTimestamp()
          });
        }
      }
    } catch (error) {
      this.handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async syncPreferences(user) {
    const { doc, getDoc, setDoc, serverTimestamp } = this.sdk.fsMod;
    const uid = sanitizeId(user.uid);
    const path = `users/${uid}/preferences/reader`;
    const ref = doc(this.db, 'users', uid, 'preferences', 'reader');

    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        this.knownDocs.preferences = true;
        const data = snap.data();
        const synced = {
          typewriter: Boolean(data.typewriter),
          textSpeed: ['slow', 'normal', 'fast'].includes(data.textSpeed) ? data.textSpeed : 'normal',
          fontSize: ['small', 'medium', 'large'].includes(data.fontSize) ? data.fontSize : 'medium',
          sceneFx: typeof data.sceneFx === 'boolean' ? data.sceneFx : true,
          soundEnabled: typeof data.soundEnabled === 'boolean' ? data.soundEnabled : true
        };
        this.preferences = synced;
        try {
          localStorage.setItem(SETTINGS_KEY, JSON.stringify(synced));
        } catch (_err) {}
      } else {
        const local = this.readLocalSettings();
        if (local) {
          await setDoc(ref, {
            userId: uid,
            ...local,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
          this.knownDocs.preferences = true;
          this.preferences = local;
        }
      }
    } catch (error) {
      this.handleFirestoreError(error, OperationType.GET, path);
    }
  }

  async syncSaves(user) {
    const { collection, query, where, limit, getDocs } = this.sdk.fsMod;
    const uid = sanitizeId(user.uid);
    const path = `users/${uid}/saves`;

    try {
      const q = query(
        collection(this.db, 'users', uid, 'saves'),
        where('userId', '==', uid),
        limit(50)
      );
      const snap = await getDocs(q);
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        const storyId = sanitizeId(data.storyId || docSnap.id);
        this.knownDocs.saves.add(storyId);

        const updatedAtIso = data.updatedAt?.toDate
          ? data.updatedAt.toDate().toISOString()
          : new Date().toISOString();

        const cloudRecord = {
          storyId,
          storyTitle: data.storyTitle || '',
          sceneTitle: data.sceneTitle || '',
          currentSceneId: data.currentSceneId,
          lineIndex: data.lineIndex || 0,
          flags: data.flags || {},
          visitedScenes: Array.isArray(data.visitedScenes) ? data.visitedScenes : [],
          history: Array.isArray(data.history) ? data.history : [],
          modules: data.modules || {},
          updatedAt: updatedAtIso
        };

        this.savesByStory[storyId] = cloudRecord;

        // Hydrate localStorage if cloud save is newer or missing locally; otherwise push newer local save
        try {
          const localRaw = localStorage.getItem(`${SAVE_PREFIX}${storyId}`);
          const localParsed = localRaw ? JSON.parse(localRaw) : null;
          const localTime = toTimestampMs(localParsed?.updatedAt);
          const cloudTime = toTimestampMs(updatedAtIso);
          if (!localParsed || cloudTime >= localTime) {
            localStorage.setItem(`${SAVE_PREFIX}${storyId}`, JSON.stringify(cloudRecord));
          } else if (localTime > cloudTime && localParsed.currentSceneId) {
            this.writeSaveNow(storyId, localParsed).catch(() => {});
          }
        } catch (_err) {}
      });

      // Push any local-only saves up to cloud on initial login
      const localKeys = this.getLocalStorageKeysWithPrefix(SAVE_PREFIX);
      for (const key of localKeys) {
        const storyId = sanitizeId(key.slice(SAVE_PREFIX.length), '');
        if (!storyId || this.knownDocs.saves.has(storyId)) continue;
        try {
          const parsed = JSON.parse(localStorage.getItem(key) || 'null');
          if (parsed && parsed.currentSceneId) {
            await this.writeSaveNow(storyId, parsed);
          }
        } catch (_err) {}
      }
    } catch (error) {
      this.handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  async syncEndings(user) {
    const { collection, query, where, limit, getDocs } = this.sdk.fsMod;
    const uid = sanitizeId(user.uid);
    const path = `users/${uid}/endings`;

    try {
      const q = query(
        collection(this.db, 'users', uid, 'endings'),
        where('userId', '==', uid),
        limit(50)
      );
      const snap = await getDocs(q);
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        const storyId = sanitizeId(data.storyId || docSnap.id);
        this.knownDocs.endings.add(storyId);

        const cloudIds = Array.isArray(data.endingIds) ? data.endingIds : [];
        let merged = [...cloudIds];
        try {
          const localIds = JSON.parse(localStorage.getItem(`${ENDINGS_PREFIX}${storyId}`) || '[]');
          if (Array.isArray(localIds)) {
            merged = Array.from(new Set([...cloudIds, ...localIds])).slice(0, 32);
          }
          localStorage.setItem(`${ENDINGS_PREFIX}${storyId}`, JSON.stringify(merged));
        } catch (_err) {}

        this.endingsByStory[storyId] = merged;
      });

      // Push any local-only unlocked endings to cloud
      const localKeys = this.getLocalStorageKeysWithPrefix(ENDINGS_PREFIX);
      for (const key of localKeys) {
        const storyId = sanitizeId(key.slice(ENDINGS_PREFIX.length), '');
        if (!storyId) continue;
        try {
          const localIds = JSON.parse(localStorage.getItem(key) || '[]');
          if (Array.isArray(localIds) && localIds.length > 0) {
            const cloudIds = this.endingsByStory[storyId] || [];
            const missingInCloud = localIds.some((id) => !cloudIds.includes(id));
            if (!this.knownDocs.endings.has(storyId) || missingInCloud) {
              await this.saveUnlockedEndings(storyId, localIds);
            }
          }
        } catch (_err) {}
      }
    } catch (error) {
      this.handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  getLocalStorageKeysWithPrefix(prefix) {
    const matches = [];
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key && key.startsWith(prefix)) {
          matches.push(key);
        }
      }
    } catch (_err) {}
    return matches;
  }

  readLocalSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return {
        typewriter: typeof parsed.typewriter === 'boolean' ? parsed.typewriter : true,
        textSpeed: ['slow', 'normal', 'fast'].includes(parsed.textSpeed) ? parsed.textSpeed : 'normal',
        fontSize: ['small', 'medium', 'large'].includes(parsed.fontSize) ? parsed.fontSize : 'medium',
        sceneFx: typeof parsed.sceneFx === 'boolean' ? parsed.sceneFx : true,
        soundEnabled: typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true
      };
    } catch (_err) {
      return null;
    }
  }

  async updateDisplayName(nextName) {
    if (!this.user || !this.db || !this.sdk || !this.profile) return null;
    const cleaned = String(nextName || '').trim().slice(0, 80);
    if (!cleaned) return this.profile;

    const { doc, updateDoc, serverTimestamp } = this.sdk.fsMod;
    const uid = sanitizeId(this.user.uid);
    const path = `users/${uid}`;
    const ref = doc(this.db, 'users', uid);

    try {
      await updateDoc(ref, {
        displayName: cleaned,
        updatedAt: serverTimestamp()
      });
      this.profile = { ...this.profile, displayName: cleaned };
      this.notify();
      return this.profile;
    } catch (error) {
      this.handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  isWishlisted(storyId) {
    const list = this.profile?.wishlistStoryIds;
    return Array.isArray(list) && list.includes(storyId);
  }

  async toggleWishlist(storyId) {
    if (!this.user || !this.db || !this.sdk || !this.profile) return false;
    const safeStoryId = sanitizeId(storyId, '');
    if (!safeStoryId) return false;

    const current = Array.isArray(this.profile.wishlistStoryIds) ? [...this.profile.wishlistStoryIds] : [];
    const exists = current.includes(safeStoryId);
    const next = exists
      ? current.filter((id) => id !== safeStoryId)
      : [...current, safeStoryId].slice(0, 50);

    const { doc, updateDoc, serverTimestamp } = this.sdk.fsMod;
    const uid = sanitizeId(this.user.uid);
    const path = `users/${uid}`;
    const ref = doc(this.db, 'users', uid);

    try {
      await updateDoc(ref, {
        wishlistStoryIds: next,
        updatedAt: serverTimestamp()
      });
      this.profile = { ...this.profile, wishlistStoryIds: next };
      this.notify();
      return !exists;
    } catch (error) {
      this.handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async savePreferences(settings) {
    if (!this.user || !this.db || !this.sdk) return;
    if (!this.knownDocs.profile) {
      await this.ensureUserProfile(this.user);
    }

    const sanitized = {
      typewriter: Boolean(settings?.typewriter),
      textSpeed: ['slow', 'normal', 'fast'].includes(settings?.textSpeed) ? settings.textSpeed : 'normal',
      fontSize: ['small', 'medium', 'large'].includes(settings?.fontSize) ? settings.fontSize : 'medium',
      sceneFx: typeof settings?.sceneFx === 'boolean' ? settings.sceneFx : true,
      soundEnabled: typeof settings?.soundEnabled === 'boolean' ? settings.soundEnabled : true
    };

    const { doc, getDoc, setDoc, updateDoc, serverTimestamp } = this.sdk.fsMod;
    const uid = sanitizeId(this.user.uid);
    const path = `users/${uid}/preferences/reader`;
    const ref = doc(this.db, 'users', uid, 'preferences', 'reader');

    try {
      if (!this.knownDocs.preferences) {
        const snap = await getDoc(ref);
        this.knownDocs.preferences = snap.exists();
      }

      if (this.knownDocs.preferences) {
        await updateDoc(ref, {
          ...sanitized,
          updatedAt: serverTimestamp()
        });
      } else {
        await setDoc(ref, {
          userId: uid,
          ...sanitized,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        this.knownDocs.preferences = true;
      }
      this.preferences = sanitized;
    } catch (error) {
      this.handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  saveStoryProgress(storyId, saveData, { immediate = false } = {}) {
    if (!this.user || !this.db || !this.sdk) return;
    const safeStoryId = sanitizeId(storyId, '');
    if (!safeStoryId || !saveData?.currentSceneId) return;

    this.pendingSavePayloads.set(safeStoryId, saveData);

    if (immediate) {
      const existingTimer = this.pendingSaveTimers.get(safeStoryId);
      if (existingTimer) {
        clearTimeout(existingTimer);
        this.pendingSaveTimers.delete(safeStoryId);
      }
      this.writeSaveNow(safeStoryId, saveData).catch(() => {});
      return;
    }

    if (this.pendingSaveTimers.has(safeStoryId)) {
      clearTimeout(this.pendingSaveTimers.get(safeStoryId));
    }

    const timer = setTimeout(() => {
      this.pendingSaveTimers.delete(safeStoryId);
      const latest = this.pendingSavePayloads.get(safeStoryId);
      if (latest) {
        this.writeSaveNow(safeStoryId, latest).catch(() => {});
      }
    }, 1500);

    this.pendingSaveTimers.set(safeStoryId, timer);
  }

  flushPendingSaves() {
    this.pendingSaveTimers.forEach((timer, storyId) => {
      clearTimeout(timer);
      const latest = this.pendingSavePayloads.get(storyId);
      if (latest && this.user) {
        this.writeSaveNow(storyId, latest).catch(() => {});
      }
    });
    this.pendingSaveTimers.clear();
  }

  async writeSaveNow(storyId, saveData) {
    if (!this.user || !this.db || !this.sdk) return;
    if (!this.knownDocs.profile) {
      await this.ensureUserProfile(this.user);
    }

    const uid = sanitizeId(this.user.uid);
    const safeStoryId = sanitizeId(storyId);
    const payload = buildSavePayload(uid, safeStoryId, saveData);
    const hash = JSON.stringify(payload);
    if (this.lastSyncedSaveHash.get(safeStoryId) === hash) {
      return;
    }

    const { doc, getDoc, setDoc, updateDoc, serverTimestamp } = this.sdk.fsMod;
    const path = `users/${uid}/saves/${safeStoryId}`;
    const ref = doc(this.db, 'users', uid, 'saves', safeStoryId);

    try {
      if (!this.knownDocs.saves.has(safeStoryId)) {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          this.knownDocs.saves.add(safeStoryId);
        }
      }

      if (this.knownDocs.saves.has(safeStoryId)) {
        const { userId: _u, storyId: _s, ...updatable } = payload;
        await updateDoc(ref, {
          ...updatable,
          updatedAt: serverTimestamp()
        });
      } else {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        this.knownDocs.saves.add(safeStoryId);
      }

      this.lastSyncedSaveHash.set(safeStoryId, hash);
      this.savesByStory[safeStoryId] = {
        ...payload,
        updatedAt: new Date().toISOString()
      };
    } catch (error) {
      this.handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  async clearStoryProgress(storyId) {
    const safeStoryId = sanitizeId(storyId, '');
    if (!safeStoryId) return;

    const timer = this.pendingSaveTimers.get(safeStoryId);
    if (timer) {
      clearTimeout(timer);
      this.pendingSaveTimers.delete(safeStoryId);
    }
    this.pendingSavePayloads.delete(safeStoryId);
    this.lastSyncedSaveHash.delete(safeStoryId);

    if (!this.user || !this.db || !this.sdk) return;

    const { doc, deleteDoc } = this.sdk.fsMod;
    const uid = sanitizeId(this.user.uid);
    const path = `users/${uid}/saves/${safeStoryId}`;
    const ref = doc(this.db, 'users', uid, 'saves', safeStoryId);

    try {
      await deleteDoc(ref);
      this.knownDocs.saves.delete(safeStoryId);
      delete this.savesByStory[safeStoryId];
      this.notify();
    } catch (error) {
      this.handleFirestoreError(error, OperationType.DELETE, path);
    }
  }

  async saveUnlockedEndings(storyId, endingIds = []) {
    if (!this.user || !this.db || !this.sdk) return;
    if (!this.knownDocs.profile) {
      await this.ensureUserProfile(this.user);
    }

    const uid = sanitizeId(this.user.uid);
    const safeStoryId = sanitizeId(storyId);
    const existing = this.endingsByStory[safeStoryId] || [];
    const merged = Array.from(new Set([...existing, ...endingIds]))
      .map((id) => sanitizeId(id, ''))
      .filter(Boolean)
      .slice(0, 32);

    const { doc, getDoc, setDoc, updateDoc, serverTimestamp } = this.sdk.fsMod;
    const path = `users/${uid}/endings/${safeStoryId}`;
    const ref = doc(this.db, 'users', uid, 'endings', safeStoryId);

    try {
      if (!this.knownDocs.endings.has(safeStoryId)) {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          this.knownDocs.endings.add(safeStoryId);
        }
      }

      if (this.knownDocs.endings.has(safeStoryId)) {
        await updateDoc(ref, {
          endingIds: merged,
          updatedAt: serverTimestamp()
        });
      } else {
        await setDoc(ref, {
          userId: uid,
          storyId: safeStoryId,
          endingIds: merged,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        this.knownDocs.endings.add(safeStoryId);
      }

      this.endingsByStory[safeStoryId] = merged;
    } catch (error) {
      this.handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export const AccountService = new AccountServiceClass();
