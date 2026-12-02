import { initializeApp, getApps } from 'firebase/app';
import { getAuth, deleteUser, signOut as fbSignOut } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { loadFromStorage, saveToStorage } from './storage';
import {
  loadSavedReelsMap,
  normalizeReelsMap,
  REELS_STORAGE_KEY,
  REELS_UPDATED_EVENT as SHARED_REELS_UPDATED_EVENT
} from './reelStorage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || ''
};

const isFirebaseReady = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.apiKey !== 'your_api_key_here' &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId
);

let syncAuth = null;
let syncDb = null;

if (isFirebaseReady) {
  try {
    const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
    syncAuth = getAuth(app);
    syncDb = getFirestore(app);
  } catch (err) {
    console.warn('CloudSync initialization warning:', err);
  }
}

export const CLOUD_SYNCED_EVENT = 'repkraft_cloud_data_synced';
export const REELS_UPDATED_EVENT = SHARED_REELS_UPDATED_EVENT;
export const LOCAL_DIRTY_EVENT = 'repkraft:local-data-dirty';

const CLOUD_OWNER_UID_KEY = 'repkraft_cloud_owner_uid';
const LOCAL_MUTATION_MS_KEY = 'repkraft_local_mutation_ms';
const CLOUD_LAST_SYNCED_MS_KEY = 'repkraft_cloud_synced_ms';
const ROUTINES_VERSION = 'v2_ppl_6day';

let syncTimerId = null;
let isHydrated = false;
let isApplyingCloudState = false;
let syncInFlightPromise = null;
let syncInFlightUid = null;
let lastCompletedSync = { uid: null, ts: 0, snapshot: null };
let listenersInitialized = false;

/** Marks initial React mount hydration complete so only real user mutations flag dirty state. */
export const markAppHydrated = () => {
  isHydrated = true;
};

/** Emits a lightweight local mutation signal from child components to schedule cloud backup. */
export const notifyLocalDataMutation = () => {
  if (!isHydrated || isApplyingCloudState) return;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(LOCAL_DIRTY_EVENT));
  } else {
    markLocalDataDirty();
  }
};

/** Registers global listeners for storage mutation events (Reels, Custom Exercises, Cardio, Diet, Guides). */
export const initCloudSyncListeners = () => {
  if (typeof window === 'undefined' || listenersInitialized) return () => {};
  listenersInitialized = true;

  const handleDirty = () => {
    markLocalDataDirty();
  };

  const handleFlushOnHide = () => {
    if (document.visibilityState === 'hidden') {
      flushPendingCloudSync();
    }
  };

  const handlePageHide = () => {
    flushPendingCloudSync();
  };

  window.addEventListener(REELS_UPDATED_EVENT, handleDirty);
  window.addEventListener(LOCAL_DIRTY_EVENT, handleDirty);
  document.addEventListener('visibilitychange', handleFlushOnHide);
  window.addEventListener('pagehide', handlePageHide);

  return () => {
    listenersInitialized = false;
    window.removeEventListener(REELS_UPDATED_EVENT, handleDirty);
    window.removeEventListener(LOCAL_DIRTY_EVENT, handleDirty);
    document.removeEventListener('visibilitychange', handleFlushOnHide);
    window.removeEventListener('pagehide', handlePageHide);
  };
};

/** Marks that the user modified exercise, routine, workout, or profile data locally. */
export const markLocalDataDirty = (explicitUser = null) => {
  if (!isHydrated || isApplyingCloudState) return;
  const now = Date.now();
  saveToStorage(LOCAL_MUTATION_MS_KEY, now);
  scheduleCloudSync(explicitUser);
};

const stripUndefinedDeep = (value) => {
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return null;
  }
};

const sanitizeMediaMapForCloud = (mediaMap) => {
  if (!mediaMap || typeof mediaMap !== 'object' || Array.isArray(mediaMap)) return {};
  const cleaned = {};
  Object.entries(mediaMap).forEach(([key, val]) => {
    if (typeof val === 'string') {
      if (val.length <= 32000) cleaned[key] = val;
    } else if (val && typeof val === 'object') {
      try {
        if (JSON.stringify(val).length <= 32000) cleaned[key] = val;
      } catch {
        // Skip unserializable media entry
      }
    }
  });
  return cleaned;
};

const capRecentObjectKeys = (obj, maxKeys = 180) => {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
  const keys = Object.keys(obj);
  if (keys.length <= maxKeys) return obj;
  const slice = keys.sort().slice(-maxKeys);
  const result = {};
  slice.forEach((k) => {
    result[k] = obj[k];
  });
  return result;
};

/** Builds a Firestore-safe snapshot of all exercise, workout, nutrition, and profile data in localStorage. */
export const collectLocalAppDataSnapshot = (uid) => {
  const nutrition = loadFromStorage('nutrition', null);
  const cappedNutrition =
    nutrition && typeof nutrition === 'object'
      ? {
          ...nutrition,
          logs: Array.isArray(nutrition.logs) ? nutrition.logs.slice(0, 400) : []
        }
      : {};

  const rawPayload = {
    uid: String(uid || ''),
    updatedAt: new Date().toISOString(),
    updatedAtMs: Date.now(),
    routinesVersion: String(loadFromStorage('routines_version', ROUTINES_VERSION) || ROUTINES_VERSION).slice(0, 64),
    routines: Array.isArray(loadFromStorage('routines', [])) ? loadFromStorage('routines', []).slice(0, 50) : [],
    customLibraryExercises: Array.isArray(loadFromStorage('user_custom_library_exercises', []))
      ? loadFromStorage('user_custom_library_exercises', []).slice(0, 500)
      : [],
    savedReelLinks: (() => {
      const r = loadSavedReelsMap();
      return r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    })(),
    waterIntakeLogs: capRecentObjectKeys(loadFromStorage('water_intake_logs', {}), 180),
    waterGoalMl: Number(loadFromStorage('water_goal_ml', 2000)) || 2000,
    bodyMeasurements: Array.isArray(loadFromStorage('body_measurements', []))
      ? loadFromStorage('body_measurements', []).slice(0, 120)
      : [],
    records: (() => {
      const r = loadFromStorage('records', {});
      return r && typeof r === 'object' && !Array.isArray(r) ? r : {};
    })(),
    progression: (() => {
      const p = loadFromStorage('progression', {});
      return p && typeof p === 'object' && !Array.isArray(p) ? p : {};
    })(),
    workoutHistory: Array.isArray(loadFromStorage('workout_history', []))
      ? loadFromStorage('workout_history', []).slice(0, 200)
      : [],
    activeSession: (() => {
      const s = loadFromStorage('active_session', null);
      return s && typeof s === 'object' && !Array.isArray(s) ? s : null;
    })(),
    exerciseGuideCompleted: (() => {
      const g = loadFromStorage('exercise_guide_completed', {});
      return g && typeof g === 'object' && !Array.isArray(g) ? g : {};
    })(),
    exerciseCustomMedia: sanitizeMediaMapForCloud(loadFromStorage('exercise_custom_media', {})),
    cardioLogs: Array.isArray(loadFromStorage('cardio_logs', []))
      ? loadFromStorage('cardio_logs', []).slice(0, 300)
      : [],
    weightHistory: Array.isArray(loadFromStorage('weight_history', []))
      ? loadFromStorage('weight_history', []).slice(-365)
      : [],
    nutrition: cappedNutrition,
    customFoodLibrary: Array.isArray(loadFromStorage('custom_food_library', []))
      ? loadFromStorage('custom_food_library', []).slice(0, 300)
      : [],
    completedDailyHabits: capRecentObjectKeys(loadFromStorage('completed_daily_habits', {}), 180),
    profileData: (() => {
      const p = loadFromStorage('repkraft_user_profile_data', {});
      return p && typeof p === 'object' && !Array.isArray(p) ? p : {};
    })()
  };

  return stripUndefinedDeep(rawPayload) || rawPayload;
};

const mergeArraysByKey = (primary = [], secondary = [], keyFn, sortNewest = false) => {
  const seen = new Map();
  [...(Array.isArray(primary) ? primary : []), ...(Array.isArray(secondary) ? secondary : [])].forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const key = keyFn(item);
    if (!key) return;
    if (!seen.has(key)) {
      seen.set(key, item);
    }
  });
  const merged = Array.from(seen.values());
  if (sortNewest) {
    merged.sort((a, b) => {
      const ta = Date.parse(a.finishedAt || a.startedAt || a.date || a.addedAt || '') || 0;
      const tb = Date.parse(b.finishedAt || b.startedAt || b.date || b.addedAt || '') || 0;
      return tb - ta;
    });
  }
  return merged;
};

const mergeSavedReelMaps = (localReels = {}, cloudReels = {}) => {
  const normLocal = normalizeReelsMap(localReels);
  const normCloud = normalizeReelsMap(cloudReels);
  const merged = {};
  const allNames = new Set([...Object.keys(normCloud), ...Object.keys(normLocal)]);
  allNames.forEach((exName) => {
    const localList = Array.isArray(normLocal[exName]) ? normLocal[exName] : [];
    const cloudList = Array.isArray(normCloud[exName]) ? normCloud[exName] : [];
    const combined = mergeArraysByKey(
      localList,
      cloudList,
      (item) => String(item.url || '').trim().toLowerCase() || item.id
    );
    if (combined.length > 0) {
      merged[exName] = combined;
    }
  });
  return merged;
};

const mergeRecordsMap = (localRecs = {}, cloudRecs = {}) => {
  const merged = { ...(cloudRecs || {}) };
  Object.entries(localRecs || {}).forEach(([name, rec]) => {
    if (!rec) return;
    const existing = merged[name];
    if (!existing) {
      merged[name] = rec;
      return;
    }
    const existingRm = Number(existing.calculated1RM || existing.weight || 0);
    const localRm = Number(rec.calculated1RM || rec.weight || 0);
    if (localRm >= existingRm) {
      merged[name] = rec;
    }
  });
  return merged;
};

const mergeProgressionMap = (localProg = {}, cloudProg = {}) => {
  const merged = {};
  const keys = new Set([...Object.keys(cloudProg || {}), ...Object.keys(localProg || {})]);
  keys.forEach((exName) => {
    const list = mergeArraysByKey(
      localProg?.[exName],
      cloudProg?.[exName],
      (pt) => `${pt.date}_${pt.oneRepMax}`
    );
    if (list.length > 0) merged[exName] = list;
  });
  return merged;
};

/** Combines unsynced local changes with an existing Firestore user snapshot without losing data. */
export const mergeLocalAndCloudAppData = (localData, cloudData) => {
  if (!cloudData) return localData;
  if (!localData) return cloudData;

  const mergedCustomExercises = mergeArraysByKey(
    localData.customLibraryExercises,
    cloudData.customLibraryExercises,
    (ex) => String(ex.name || '').trim().toLowerCase() || ex.id
  ).slice(0, 500);

  const mergedWorkoutHistory = mergeArraysByKey(
    localData.workoutHistory,
    cloudData.workoutHistory,
    (w) => w.id || `${w.startedAt || w.date || ''}_${w.name || ''}`,
    true
  ).slice(0, 200);

  const mergedCardioLogs = mergeArraysByKey(
    localData.cardioLogs,
    cloudData.cardioLogs,
    (c) => c.id || `${c.date || ''}_${c.title || c.type || ''}`,
    true
  ).slice(0, 300);

  const mergedWeightHistory = mergeArraysByKey(
    cloudData.weightHistory,
    localData.weightHistory,
    (w) => (typeof w === 'object' ? w.date : String(w))
  ).slice(-365);

  const mergedFoods = mergeArraysByKey(
    localData.customFoodLibrary,
    cloudData.customFoodLibrary,
    (f) => f.id || String(f.name || '').trim().toLowerCase()
  ).slice(0, 300);

  const mergedNutritionLogs = mergeArraysByKey(
    localData.nutrition?.logs,
    cloudData.nutrition?.logs,
    (l) => l.id || `${l.date || ''}_${l.name || ''}`
  ).slice(0, 400);

  const mergedNutrition = {
    ...(cloudData.nutrition || {}),
    ...(localData.nutrition || {}),
    logs: mergedNutritionLogs
  };

  const mergedHabits = { ...(cloudData.completedDailyHabits || {}) };
  Object.entries(localData.completedDailyHabits || {}).forEach(([dateKey, dayVal]) => {
    mergedHabits[dateKey] =
      dayVal && typeof dayVal === 'object'
        ? { ...(mergedHabits[dateKey] || {}), ...dayVal }
        : dayVal;
  });

  return {
    ...cloudData,
    uid: localData.uid || cloudData.uid,
    updatedAt: new Date().toISOString(),
    updatedAtMs: Date.now(),
    routinesVersion: localData.routinesVersion || cloudData.routinesVersion || ROUTINES_VERSION,
    routines:
      Array.isArray(localData.routines) && localData.routines.length > 0
        ? localData.routines
        : cloudData.routines || [],
    customLibraryExercises: mergedCustomExercises,
    savedReelLinks: mergeSavedReelMaps(localData.savedReelLinks, cloudData.savedReelLinks),
    waterIntakeLogs: {
      ...(cloudData.waterIntakeLogs || {}),
      ...(localData.waterIntakeLogs || {})
    },
    waterGoalMl: localData.waterGoalMl || cloudData.waterGoalMl || 2000,
    bodyMeasurements: mergeArraysByKey(
      localData.bodyMeasurements,
      cloudData.bodyMeasurements,
      (m) => m.id || m.date,
      true
    ).slice(0, 120),
    records: mergeRecordsMap(localData.records, cloudData.records),
    progression: mergeProgressionMap(localData.progression, cloudData.progression),
    workoutHistory: mergedWorkoutHistory,
    activeSession: localData.activeSession || cloudData.activeSession || null,
    exerciseGuideCompleted: {
      ...(cloudData.exerciseGuideCompleted || {}),
      ...(localData.exerciseGuideCompleted || {})
    },
    exerciseCustomMedia: {
      ...(cloudData.exerciseCustomMedia || {}),
      ...(localData.exerciseCustomMedia || {})
    },
    cardioLogs: mergedCardioLogs,
    weightHistory: mergedWeightHistory,
    nutrition: mergedNutrition,
    customFoodLibrary: mergedFoods,
    completedDailyHabits: capRecentObjectKeys(mergedHabits, 180),
    profileData: {
      ...(cloudData.profileData || {}),
      ...(localData.profileData || {})
    }
  };
};

/** Applies a cloud/merged snapshot cleanly to localStorage and broadcasts UI refresh events. */
export const applyAppDataToLocalStorage = (snapshot) => {
  if (!snapshot || typeof snapshot !== 'object') return snapshot;

  isApplyingCloudState = true;
  try {
    if (Array.isArray(snapshot.routines)) {
      saveToStorage('routines', snapshot.routines);
    }
    if (snapshot.routinesVersion) {
      saveToStorage('routines_version', snapshot.routinesVersion);
    }
    if (Array.isArray(snapshot.customLibraryExercises)) {
      saveToStorage('user_custom_library_exercises', snapshot.customLibraryExercises);
    }
    if (snapshot.savedReelLinks && typeof snapshot.savedReelLinks === 'object') {
      saveToStorage(REELS_STORAGE_KEY, normalizeReelsMap(snapshot.savedReelLinks));
    }
    if (snapshot.records && typeof snapshot.records === 'object') {
      saveToStorage('records', snapshot.records);
    }
    if (snapshot.progression && typeof snapshot.progression === 'object') {
      saveToStorage('progression', snapshot.progression);
    }
    if (Array.isArray(snapshot.workoutHistory)) {
      saveToStorage('workout_history', snapshot.workoutHistory);
    }
    saveToStorage('active_session', snapshot.activeSession || null);
    if (snapshot.exerciseGuideCompleted && typeof snapshot.exerciseGuideCompleted === 'object') {
      saveToStorage('exercise_guide_completed', snapshot.exerciseGuideCompleted);
    }
    if (snapshot.exerciseCustomMedia && typeof snapshot.exerciseCustomMedia === 'object') {
      saveToStorage('exercise_custom_media', snapshot.exerciseCustomMedia);
    }
    if (Array.isArray(snapshot.cardioLogs)) {
      saveToStorage('cardio_logs', snapshot.cardioLogs);
    }
    if (Array.isArray(snapshot.weightHistory)) {
      saveToStorage('weight_history', snapshot.weightHistory);
    }
    if (snapshot.waterIntakeLogs && typeof snapshot.waterIntakeLogs === 'object') {
      saveToStorage('water_intake_logs', snapshot.waterIntakeLogs);
    }
    if (snapshot.waterGoalMl) {
      saveToStorage('water_goal_ml', Number(snapshot.waterGoalMl) || 2000);
    }
    if (Array.isArray(snapshot.bodyMeasurements)) {
      saveToStorage('body_measurements', snapshot.bodyMeasurements);
    }
    if (snapshot.nutrition && typeof snapshot.nutrition === 'object') {
      saveToStorage('nutrition', snapshot.nutrition);
    }
    if (Array.isArray(snapshot.customFoodLibrary)) {
      saveToStorage('custom_food_library', snapshot.customFoodLibrary);
    }
    if (snapshot.completedDailyHabits && typeof snapshot.completedDailyHabits === 'object') {
      saveToStorage('completed_daily_habits', snapshot.completedDailyHabits);
    }
    if (snapshot.profileData && typeof snapshot.profileData === 'object') {
      saveToStorage('repkraft_user_profile_data', snapshot.profileData);
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(REELS_UPDATED_EVENT));
      window.dispatchEvent(new CustomEvent(CLOUD_SYNCED_EVENT, { detail: snapshot }));
    }
  } finally {
    isApplyingCloudState = false;
  }

  return snapshot;
};

/** Writes a clean empty/default workspace into localStorage when switching to a brand-new user account. */
export const resetWorkspaceToDefaultsForNewAccount = (defaults = {}) => {
  const hasExplicitReels = defaults.savedReelLinks && typeof defaults.savedReelLinks === 'object';
  if (!hasExplicitReels && typeof localStorage !== 'undefined') {
    localStorage.removeItem('ironpulse_saved_reel_links');
  }
  const emptySnapshot = {
    routinesVersion: ROUTINES_VERSION,
    routines: defaults.routines || [],
    customLibraryExercises: [],
    ...(hasExplicitReels ? { savedReelLinks: defaults.savedReelLinks } : {}),
    records: defaults.records || {},
    progression: defaults.progression || {},
    workoutHistory: defaults.workoutHistory || [],
    activeSession: null,
    exerciseGuideCompleted: {},
    exerciseCustomMedia: {},
    cardioLogs: [],
    weightHistory: defaults.weightHistory || [],
    nutrition: defaults.nutrition || { logs: [] },
    customFoodLibrary: [],
    completedDailyHabits: {},
    profileData: {}
  };
  return applyAppDataToLocalStorage(emptySnapshot);
};

const writeSnapshotToFirestore = async (uid, snapshot) => {
  if (!isFirebaseReady || !syncDb || !uid || syncAuth?.currentUser?.uid !== uid) {
    return false;
  }

  const stateRef = doc(syncDb, 'users', uid, 'app_data', 'state');
  const payload = stripUndefinedDeep({
    ...snapshot,
    uid,
    updatedAt: new Date().toISOString(),
    updatedAtMs: Date.now()
  });

  await setDoc(stateRef, {
    ...payload,
    serverUpdatedAt: serverTimestamp()
  });

  // Also sync normalized savedReels directly to users/{uid}.savedReels
  const userDocRef = doc(syncDb, 'users', uid);
  await setDoc(
    userDocRef,
    { savedReels: normalizeReelsMap(payload.savedReelLinks || {}) },
    { merge: true }
  ).catch(() => {});

  saveToStorage(CLOUD_LAST_SYNCED_MS_KEY, payload.updatedAtMs);
  saveToStorage(LOCAL_MUTATION_MS_KEY, 0);
  return true;
};

/** Immediately pushes current local data to Firestore for the active authenticated user. */
export const pushLocalDataToCloud = async (user = null) => {
  const fbUser = syncAuth?.currentUser;
  const uid = user?.uid || fbUser?.uid;
  if (!isFirebaseReady || !syncDb || !uid || fbUser?.uid !== uid) return false;

  const isGuestUser = Boolean(user?.isGuest || fbUser?.isAnonymous);
  const lastOwnerUid = loadFromStorage(CLOUD_OWNER_UID_KEY, null);
  // Avoid overwriting a guest anonymous bucket with a signed-out permanent user's cached local state
  if (isGuestUser && lastOwnerUid && lastOwnerUid !== uid) {
    return false;
  }

  try {
    const snapshot = collectLocalAppDataSnapshot(uid);
    const ok = await writeSnapshotToFirestore(uid, snapshot);
    if (ok) {
      lastCompletedSync = { uid, ts: Date.now(), snapshot };
      if (!isGuestUser) {
        saveToStorage(CLOUD_OWNER_UID_KEY, uid);
      }
    }
    return ok;
  } catch (err) {
    console.warn('Could not push app data to Firestore:', err?.code || err?.message);
    return false;
  }
};

/** Schedules a debounced background push to Firestore after a local edit. */
export const scheduleCloudSync = (explicitUser = null) => {
  if (!isFirebaseReady || !syncDb || isApplyingCloudState) return;
  if (syncTimerId) clearTimeout(syncTimerId);
  syncTimerId = setTimeout(() => {
    syncTimerId = null;
    const storedUser = explicitUser || loadFromStorage('repkraft_user_auth', null);
    pushLocalDataToCloud(storedUser);
  }, 500);
};

/** Flushes any pending scheduled sync immediately (critical right before Sign Out!). */
export const flushPendingCloudSync = async (explicitUser = null) => {
  if (syncTimerId) {
    clearTimeout(syncTimerId);
    syncTimerId = null;
  }
  if (syncInFlightPromise) {
    try {
      await syncInFlightPromise;
    } catch {
      // Ignore prior error and still flush latest local snapshot
    }
  }
  const activeUser = explicitUser || loadFromStorage('repkraft_user_auth', null);
  const localMutationMs = Number(loadFromStorage(LOCAL_MUTATION_MS_KEY, 0)) || 0;
  const uid = activeUser?.uid || syncAuth?.currentUser?.uid;
  if (!uid || syncAuth?.currentUser?.uid !== uid) return false;

  const isGuestUser = Boolean(activeUser?.isGuest || syncAuth?.currentUser?.isAnonymous);
  const lastOwnerUid = loadFromStorage(CLOUD_OWNER_UID_KEY, null);
  const needsSync =
    localMutationMs > 0 ||
    !loadFromStorage(CLOUD_LAST_SYNCED_MS_KEY, 0) ||
    (!isGuestUser && lastOwnerUid !== uid);

  if (needsSync) {
    return pushLocalDataToCloud(activeUser);
  }
  return true;
};

/**
 * Synchronizes local app/exercise state with Firestore on Sign Up, Sign In, Startup Auth Restore, or Guest Upgrade.
 * Returns the resolved synced snapshot if applied/merged, or null if skipped.
 */
export const syncUserAppDataOnAuth = async (user, options = {}) => {
  const { mergedFromGuestUid = null, defaults = {} } = options;
  const fbUser = syncAuth?.currentUser;
  const uid = user?.uid || fbUser?.uid;

  if (!isFirebaseReady || !syncDb || !uid || fbUser?.uid !== uid) {
    return null;
  }

  if (syncInFlightPromise && syncInFlightUid === uid) {
    return syncInFlightPromise;
  }

  if (
    lastCompletedSync.uid === uid &&
    Date.now() - lastCompletedSync.ts < 3000 &&
    !mergedFromGuestUid
  ) {
    return lastCompletedSync.snapshot;
  }

  const run = async () => {
    const isGuestUser = Boolean(user?.isGuest || fbUser?.isAnonymous);
    const lastOwnerUid = loadFromStorage(CLOUD_OWNER_UID_KEY, null);
    const localMutationMs = Number(loadFromStorage(LOCAL_MUTATION_MS_KEY, 0)) || 0;
    const lastSyncedMs = Number(loadFromStorage(CLOUD_LAST_SYNCED_MS_KEY, 0)) || 0;

    // Guest browsing on a device previously used by a signed-in user: keep device screen intact
    // without polluting a separate guest doc or wiping the user's cached local state.
    if (isGuestUser && lastOwnerUid && lastOwnerUid !== uid) {
      return null;
    }

    const stateRef = doc(syncDb, 'users', uid, 'app_data', 'state');
    let cloudData = null;
    try {
      const snap = await getDoc(stateRef);
      cloudData = snap.exists() ? snap.data() : null;
    } catch (err) {
      console.warn('Could not read cloud app data from Firestore:', err?.code || err?.message);
      return null;
    }

    const isSwitchingAccounts = Boolean(
      !isGuestUser && lastOwnerUid && lastOwnerUid !== uid && !mergedFromGuestUid
    );

    if (isSwitchingAccounts) {
      if (cloudData) {
        const applied = applyAppDataToLocalStorage(cloudData);
        saveToStorage(CLOUD_OWNER_UID_KEY, uid);
        saveToStorage(CLOUD_LAST_SYNCED_MS_KEY, cloudData.updatedAtMs || Date.now());
        saveToStorage(LOCAL_MUTATION_MS_KEY, 0);
        return applied;
      }

      const freshDefault = resetWorkspaceToDefaultsForNewAccount(defaults);
      const snapshotToPush = collectLocalAppDataSnapshot(uid);
      await writeSnapshotToFirestore(uid, snapshotToPush).catch((e) =>
        console.warn('Could not seed new account cloud state:', e)
      );
      saveToStorage(CLOUD_OWNER_UID_KEY, uid);
      return freshDefault;
    }

    // Same user returning, fresh browser/PWA, or Guest upgrading to permanent account
    if (!cloudData) {
      const localSnapshot = collectLocalAppDataSnapshot(uid);
      await writeSnapshotToFirestore(uid, localSnapshot).catch((e) =>
        console.warn('Could not upload initial cloud state:', e)
      );
      if (!isGuestUser) {
        saveToStorage(CLOUD_OWNER_UID_KEY, uid);
      }
      return null;
    }

    const hasOfflineEdits = localMutationMs > 0;
    const hasGuestWorkBeforeFirstLogin = Boolean(!lastOwnerUid && (localMutationMs > 0 || mergedFromGuestUid));

    if (hasOfflineEdits || hasGuestWorkBeforeFirstLogin) {
      const localSnapshot = collectLocalAppDataSnapshot(uid);
      const merged = mergeLocalAndCloudAppData(localSnapshot, cloudData);
      applyAppDataToLocalStorage(merged);
      await writeSnapshotToFirestore(uid, merged).catch((e) =>
        console.warn('Could not push merged cloud state:', e)
      );
      if (!isGuestUser) {
        saveToStorage(CLOUD_OWNER_UID_KEY, uid);
      }
      return merged;
    }

    // Fresh device or clean local cache matching this account: restore authoritative cloud snapshot
    applyAppDataToLocalStorage(cloudData);
    if (!isGuestUser) {
      saveToStorage(CLOUD_OWNER_UID_KEY, uid);
    }
    saveToStorage(CLOUD_LAST_SYNCED_MS_KEY, cloudData.updatedAtMs || Date.now());
    saveToStorage(LOCAL_MUTATION_MS_KEY, 0);
    return cloudData;
  };

  syncInFlightUid = uid;
  syncInFlightPromise = run()
    .then((result) => {
      lastCompletedSync = { uid, ts: Date.now(), snapshot: result };
      return result;
    })
    .finally(() => {
      syncInFlightPromise = null;
      syncInFlightUid = null;
    });
  return syncInFlightPromise;
};

/** Permanently deletes the user's Firestore documents, Firebase Auth account, and local browser storage. */
export const deleteAccountAndAllData = async (currentUser = null) => {
  if (syncTimerId) {
    clearTimeout(syncTimerId);
    syncTimerId = null;
  }

  const fbUser = syncAuth?.currentUser;
  const uid = fbUser?.uid || currentUser?.uid;

  if (isFirebaseReady && syncDb && uid && fbUser?.uid === uid) {
    try {
      await deleteDoc(doc(syncDb, 'users', uid, 'app_data', 'state'));
    } catch (err) {
      console.warn('Delete app_data/state warning:', err?.code || err?.message);
    }
    try {
      await deleteDoc(doc(syncDb, 'users', uid));
    } catch (err) {
      console.warn('Delete users doc warning:', err?.code || err?.message);
    }
  }

  if (isFirebaseReady && fbUser) {
    try {
      await deleteUser(fbUser);
    } catch (err) {
      console.warn('Firebase Auth deleteUser warning (signing out instead):', err?.code || err?.message);
      try {
        await fbSignOut(syncAuth);
      } catch {
        // Ignore signOut fallback error
      }
    }
  }

  if (typeof localStorage !== 'undefined') {
    Object.keys(localStorage).forEach((k) => {
      if (k.startsWith('ironpulse_') || k.startsWith('repkraft_')) {
        localStorage.removeItem(k);
      }
    });
  }

  lastCompletedSync = { uid: null, ts: 0, snapshot: null };
  return { ok: true };
};
