import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  DEFAULT_ROUTINES,
  INITIAL_PREVIOUS_RECORDS,
  INITIAL_BODY_WEIGHT_HISTORY,
  INITIAL_STRENGTH_PROGRESSION,
  INITIAL_NUTRITION_DATA,
  loadFromStorage,
  saveToStorage,
  calculate1RM
} from './utils/storage';

import BottomNav from './components/BottomNav';
import HomeDashboardTab from './components/HomeDashboardTab';
import WorkoutTab from './components/WorkoutTab';
import WorkoutHistoryTab from './components/WorkoutHistoryTab';
import RoutinesTab from './components/RoutinesTab';
import ProgressTab from './components/ProgressTab';
import NutritionTab from './components/NutritionTab';
import ExerciseLibraryTab from './components/ExerciseLibraryTab';
import CardioTab from './components/CardioTab';
import ProfileTab from './components/ProfileTab';
import ExerciseFormModal from './components/ExerciseFormModal';
import FloatingAICoach from './components/FloatingAICoach';
import AuthModal from './components/AuthModal';
import AdminDashboard from './components/AdminDashboard';
import { getStoredUser, logoutUser, persistUser, initAuthListener } from './utils/authService';
import {
  getClientEnvironmentMetadata,
  logAnalyticsEvent,
  mergeGuestIntoUserAnalytics,
  reconcileDeviceAnalytics,
  upsertAnalyticsUser
} from './utils/analyticsService';
import {
  CLOUD_SYNCED_EVENT,
  flushPendingCloudSync,
  initCloudSyncListeners,
  markAppHydrated,
  markLocalDataDirty,
  syncUserAppDataOnAuth
} from './utils/cloudSyncService';
import { fetchSupportWhatsAppFromFirestore } from './utils/whatsappService';
import { computeWorkoutVolumeKg, toLocalDateStr } from './utils/storage';
import { Dumbbell, Sun, Moon, LogIn } from 'lucide-react';

const isAdminRoutePath = () => {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.toLowerCase();
  return path === '/admin' || path === '/admin/' || window.location.hash === '#admin';
};

const persistStateIfChanged = (key, data, isMounted, user) => {
  try {
    const prevRaw = localStorage.getItem(`ironpulse_${key}`);
    const nextRaw = JSON.stringify(data);
    if (prevRaw === nextRaw) return false;
  } catch {
    // Fallback to direct save
  }
  const saved = saveToStorage(key, data);
  if (saved && isMounted) {
    markLocalDataDirty(user);
  }
  return saved;
};

export default function App() {
  const [activeTab, setActiveTab] = useState(() => {
    if (typeof window === 'undefined') return 'home';
    const param = new URLSearchParams(window.location.search).get('tab')?.toLowerCase();
    if (param === 'food' || param === 'nutrition') return 'nutrition';
    if (['home', 'workout', 'history', 'exercises', 'cardio', 'routines', 'stats', 'profile'].includes(param)) {
      return param;
    }
    return 'home';
  });
  const [isAdminRoute, setIsAdminRoute] = useState(() => isAdminRoutePath());

  // Listen for browser Back/Forward navigation on /admin
  useEffect(() => {
    const handlePop = () => setIsAdminRoute(isAdminRoutePath());
    window.addEventListener('popstate', handlePop);
    window.addEventListener('hashchange', handlePop);
    return () => {
      window.removeEventListener('popstate', handlePop);
      window.removeEventListener('hashchange', handlePop);
    };
  }, []);

  const navigateToAdmin = () => {
    window.history.pushState({}, '', '/admin');
    setIsAdminRoute(true);
  };

  const navigateBackFromAdmin = () => {
    window.history.pushState({}, '', '/');
    setIsAdminRoute(false);
  };

  // Authentication State
  const [currentUser, setCurrentUser] = useState(() => getStoredUser());
  const [showAuthModal, setShowAuthModal] = useState(() => !getStoredUser() && !isAdminRoutePath());
  const [isUpgradeAuth, setIsUpgradeAuth] = useState(false);

  // Track initial app visit on launch & detect Home Screen PWA installations (`appinstalled`)
  useEffect(() => {
    const existing = getStoredUser();
    reconcileDeviceAnalytics(existing);
    if (!isAdminRoutePath() && existing) {
      logAnalyticsEvent('app_visit', { route: window.location.pathname }, existing);
    }

    const handleAppInstalled = () => {
      if (isAdminRoutePath()) return;
      const activeUser = getStoredUser();
      const env = getClientEnvironmentMetadata();
      if (activeUser) {
        upsertAnalyticsUser(activeUser, { isInstalledPWA: true });
      }
      logAnalyticsEvent(
        'pwa_installed',
        { deviceType: env.deviceType, browser: env.browser },
        activeUser
      );
    };

    window.addEventListener('appinstalled', handleAppInstalled);
    return () => window.removeEventListener('appinstalled', handleAppInstalled);
  }, []);

  const lastLoginLoggedRef = useRef({ uid: null, ts: 0 });
  const hasMountedDataEffectsRef = useRef(false);
  const currentUserRef = useRef(currentUser);

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  // Theme Mode: 'light' or 'dark' (Default to colorful vibrant light mode)
  const [theme, setTheme] = useState(() => {
    return loadFromStorage('theme', 'light');
  });

  const isDark = theme === 'dark';

  // Toggle theme and update HTML root class
  useEffect(() => {
    saveToStorage('theme', theme);
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  // Selected exercise for form demonstration modal
  const [selectedGuideExercise, setSelectedGuideExercise] = useState(null);

  // Application State backed by localStorage (versioned routines check so 6-day split updates seamlessly)
  const ROUTINES_VERSION = 'v2_ppl_6day';
  const [routines, setRoutines] = useState(() => {
    const savedVersion = loadFromStorage('routines_version', null);
    if (savedVersion !== ROUTINES_VERSION) {
      saveToStorage('routines_version', ROUTINES_VERSION);
      saveToStorage('routines', DEFAULT_ROUTINES);
      return DEFAULT_ROUTINES;
    }
    return loadFromStorage('routines', DEFAULT_ROUTINES);
  });
  const [records, setRecords] = useState(() =>
    loadFromStorage('records', INITIAL_PREVIOUS_RECORDS)
  );
  const [progressionData, setProgressionData] = useState(() =>
    loadFromStorage('progression', INITIAL_STRENGTH_PROGRESSION)
  );
  const [weightHistory, setWeightHistory] = useState(() =>
    loadFromStorage('weight_history', INITIAL_BODY_WEIGHT_HISTORY)
  );
  const [nutritionData, setNutritionData] = useState(() =>
    loadFromStorage('nutrition', INITIAL_NUTRITION_DATA)
  );
  const [workoutHistory, setWorkoutHistory] = useState(() =>
    loadFromStorage('workout_history', [])
  );
  const [activeSession, setActiveSession] = useState(() =>
    loadFromStorage('active_session', null)
  );

  const applySyncedSnapshotToReactState = useCallback((snapshot) => {
    if (!snapshot || typeof snapshot !== 'object') return;
    if (Array.isArray(snapshot.routines) && snapshot.routines.length > 0) {
      setRoutines(snapshot.routines);
    }
    if (snapshot.records && typeof snapshot.records === 'object') {
      setRecords(snapshot.records);
    }
    if (snapshot.progression && typeof snapshot.progression === 'object') {
      setProgressionData(snapshot.progression);
    }
    if (Array.isArray(snapshot.weightHistory)) {
      setWeightHistory(snapshot.weightHistory);
    }
    if (snapshot.nutrition && typeof snapshot.nutrition === 'object') {
      setNutritionData(snapshot.nutrition);
    }
    if (Array.isArray(snapshot.workoutHistory)) {
      setWorkoutHistory(snapshot.workoutHistory);
    }
    setActiveSession(snapshot.activeSession || null);
  }, []);

  const runCloudSyncForUser = useCallback(async (userObj, mergedFromGuestUid = null) => {
    if (!userObj?.uid) return;
    const synced = await syncUserAppDataOnAuth(userObj, {
      mergedFromGuestUid,
      defaults: {
        routines: DEFAULT_ROUTINES,
        records: INITIAL_PREVIOUS_RECORDS,
        progression: INITIAL_STRENGTH_PROGRESSION,
        weightHistory: INITIAL_BODY_WEIGHT_HISTORY,
        nutrition: INITIAL_NUTRITION_DATA,
        workoutHistory: []
      }
    });
    if (synced) {
      applySyncedSnapshotToReactState(synced);
    }
  }, [applySyncedSnapshotToReactState]);

  useEffect(() => {
    fetchSupportWhatsAppFromFirestore();
    const cleanupListeners = initCloudSyncListeners();
    const hydrateTimer = setTimeout(() => {
      markAppHydrated();
    }, 50);

    const handleCloudSyncedEvent = (ev) => {
      if (ev?.detail) {
        applySyncedSnapshotToReactState(ev.detail);
      }
    };
    window.addEventListener(CLOUD_SYNCED_EVENT, handleCloudSyncedEvent);

    return () => {
      clearTimeout(hydrateTimer);
      if (typeof cleanupListeners === 'function') cleanupListeners();
      window.removeEventListener(CLOUD_SYNCED_EVENT, handleCloudSyncedEvent);
    };
  }, [applySyncedSnapshotToReactState]);

  // Sync Firebase OAuth redirects & active Firebase auth state cleanly on startup
  useEffect(() => {
    const unsubscribe = initAuthListener((syncedUser) => {
      if (syncedUser) {
        const { mergedFromGuestUid, ...cleanUser } = syncedUser;
        mergeGuestIntoUserAnalytics(cleanUser, mergedFromGuestUid);
        setCurrentUser(cleanUser);
        persistUser(cleanUser);
        setShowAuthModal(false);
        setIsUpgradeAuth(false);
        runCloudSyncForUser(cleanUser, mergedFromGuestUid);
        const now = Date.now();
        if (lastLoginLoggedRef.current.uid !== cleanUser.uid || now - lastLoginLoggedRef.current.ts > 4000) {
          lastLoginLoggedRef.current = { uid: cleanUser.uid, ts: now };
          logAnalyticsEvent('user_login', { authProvider: cleanUser.provider }, cleanUser);
        }
      }
    });
    return () => {
      if (typeof unsubscribe === 'function') unsubscribe();
    };
  }, [runCloudSyncForUser]);

  const handleAuthSuccess = (user) => {
    const { mergedFromGuestUid, ...cleanUser } = user || {};
    if (cleanUser && !cleanUser.isGuest) {
      mergeGuestIntoUserAnalytics(cleanUser, mergedFromGuestUid);
    }
    setCurrentUser(cleanUser);
    persistUser(cleanUser);
    setShowAuthModal(false);
    setIsUpgradeAuth(false);
    runCloudSyncForUser(cleanUser, mergedFromGuestUid);
    const now = Date.now();
    if (lastLoginLoggedRef.current.uid !== cleanUser?.uid || now - lastLoginLoggedRef.current.ts > 4000) {
      lastLoginLoggedRef.current = { uid: cleanUser?.uid, ts: now };
      logAnalyticsEvent(
        'user_login',
        { authProvider: cleanUser?.isGuest ? 'guest' : cleanUser?.provider || 'email' },
        cleanUser
      );
    }
  };

  const handleLogout = async () => {
    try {
      await flushPendingCloudSync(currentUser);
    } catch (err) {
      console.warn('Pre-logout cloud sync flush warning:', err);
    }
    await logoutUser();
    setCurrentUser(null);
    setShowAuthModal(true);
    setIsUpgradeAuth(false);
  };

  const handleOpenUpgradeAuth = () => {
    setIsUpgradeAuth(true);
    setShowAuthModal(true);
  };

  // Sync state to localStorage & mark cloud sync dirty only when values actually change
  useEffect(() => {
    persistStateIfChanged('routines', routines, hasMountedDataEffectsRef.current, currentUserRef.current);
  }, [routines]);

  useEffect(() => {
    persistStateIfChanged('records', records, hasMountedDataEffectsRef.current, currentUserRef.current);
  }, [records]);

  useEffect(() => {
    persistStateIfChanged('progression', progressionData, hasMountedDataEffectsRef.current, currentUserRef.current);
  }, [progressionData]);

  useEffect(() => {
    persistStateIfChanged('weight_history', weightHistory, hasMountedDataEffectsRef.current, currentUserRef.current);
  }, [weightHistory]);

  useEffect(() => {
    persistStateIfChanged('nutrition', nutritionData, hasMountedDataEffectsRef.current, currentUserRef.current);
  }, [nutritionData]);

  useEffect(() => {
    persistStateIfChanged('workout_history', workoutHistory, hasMountedDataEffectsRef.current, currentUserRef.current);
  }, [workoutHistory]);

  useEffect(() => {
    persistStateIfChanged('active_session', activeSession, hasMountedDataEffectsRef.current, currentUserRef.current);
  }, [activeSession]);

  useEffect(() => {
    hasMountedDataEffectsRef.current = true;
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  };

  const handleSaveWorkout = (completedWorkout) => {
    const totalVolumeKg = computeWorkoutVolumeKg(completedWorkout);

    const startMs = Date.parse(completedWorkout.startedAt || completedWorkout.startTime || '');
    const durationMinutes =
      startMs && !Number.isNaN(startMs) ? Math.max(1, Math.round((Date.now() - startMs) / 60000)) : 35;

    const workoutName = completedWorkout.name || completedWorkout.routineName || 'Workout';
    const finishedWorkoutObj = {
      ...completedWorkout,
      name: workoutName,
      totalVolume: totalVolumeKg,
      durationMinutes,
      date: toLocalDateStr(new Date()),
      completedAt: new Date().toISOString()
    };
    setWorkoutHistory((prev) => [finishedWorkoutObj, ...prev]);

    logAnalyticsEvent('workout_completed', {
      workoutName,
      category: completedWorkout.category || workoutName,
      totalVolume: totalVolumeKg,
      durationMinutes
    });
  };

  const handleRecordPr = (exerciseName, weight, reps) => {
    const calculated = calculate1RM(weight, reps);
    const now = new Date();
    const dateStr = `${now.getMonth() + 1}/${now.getDate() < 10 ? '0' : ''}${now.getDate()}`;

    const newRecords = {
      ...records,
      [exerciseName]: {
        weight,
        reps,
        date: new Date().toISOString().split('T')[0],
        calculated1RM: calculated
      }
    };
    setRecords(newRecords);

    const existingList = progressionData[exerciseName] || [];
    const updatedProgression = {
      ...progressionData,
      [exerciseName]: [...existingList, { date: dateStr, oneRepMax: calculated }]
    };
    setProgressionData(updatedProgression);
  };

  const handleAddBodyWeight = (newEntry) => {
    const formatted =
      typeof newEntry === 'number'
        ? {
            date: `${new Date().getMonth() + 1}/${new Date().getDate() < 10 ? '0' : ''}${new Date().getDate()}`,
            weight: newEntry
          }
        : newEntry;
    if (!formatted || Number.isNaN(Number(formatted.weight))) return;
    setWeightHistory((prev) => [...prev, formatted]);
  };

  const handleStartRoutineNow = (routine) => {
    const initialExercises = (routine.exercises || []).map((ex, idx) => ({
      id: `${ex.id}-${Date.now()}-${idx}`,
      name: ex.name,
      muscleGroup: ex.muscleGroup,
      customVideoUrl: ex.customVideoUrl || '',
      restSeconds: ex.restSeconds || 90,
      sets: Array.from({ length: ex.targetSets || 2 }).map((_, sIdx) => ({
        setNumber: sIdx + 1,
        weight: records[ex.name]?.weight || 50,
        reps: ex.defaultReps || 10,
        completed: false,
        isPr: false
      }))
    }));

    setActiveSession({
      id: `session-${Date.now()}`,
      name: routine.name,
      category: routine.category || 'PPL',
      routineId: routine.id,
      startedAt: new Date().toISOString(),
      exercises: initialExercises
    });

    logAnalyticsEvent('workout_started', {
      workoutName: routine.name,
      category: routine.category || 'PPL'
    });

    setActiveTab('workout');
  };

  if (isAdminRoute) {
    return (
      <AdminDashboard
        currentUser={currentUser}
        onAdminUserAuthenticated={handleAuthSuccess}
        onBackToApp={navigateBackFromAdmin}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F7FA] dark:bg-[#0F1115] text-slate-900 dark:text-white flex flex-col font-sans max-w-lg mx-auto shadow-2xl relative border-x border-slate-200/80 dark:border-[#2D333B]/40 transition-colors duration-200">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-[#0F1115]/90 backdrop-blur-md px-4 py-3 border-b border-slate-200/80 dark:border-[#2D333B]/70 flex items-center justify-between transition-colors">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-teal-500 via-blue-600 to-indigo-600 dark:from-[#A3E635] dark:to-emerald-400 flex items-center justify-center text-white dark:text-black font-black shadow-md shadow-blue-500/20 dark:shadow-[0_0_15px_rgba(163,230,53,0.35)]">
            <Dumbbell className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <h1 className="text-lg font-black tracking-wider uppercase text-slate-900 dark:text-white flex items-center gap-1 leading-none">
              REP<span className="text-teal-600 dark:text-[#A3E635]">KRAFT</span>
            </h1>
            <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 tracking-widest uppercase">
              Master Your Routine
            </span>
          </div>
        </div>

        {/* Right Header Actions: Account Status Pill & Theme Toggle */}
        <div className="flex items-center gap-2">
          {(!currentUser || currentUser.isGuest) ? (
            <button
              onClick={handleOpenUpgradeAuth}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold uppercase tracking-wider transition-all active:scale-95 cursor-pointer shadow-xs"
              title="Sign In or Create Account"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Sign In</span>
            </button>
          ) : (
            <button
              onClick={() => setActiveTab('profile')}
              className="flex items-center gap-1.5 pl-1.5 pr-2.5 py-1 rounded-full bg-teal-50 hover:bg-teal-100 dark:bg-[#181B20] dark:hover:bg-[#22262E] border border-teal-200 dark:border-[#2D333B] text-xs font-bold text-teal-800 dark:text-[#A3E635] transition-all active:scale-95 cursor-pointer shadow-xs"
              title="View Profile"
            >
              <span className="w-5 h-5 rounded-full hero-gradient text-white text-[10px] font-black flex items-center justify-center uppercase">
                {(currentUser.displayName || currentUser.email || 'A').charAt(0)}
              </span>
              <span className="text-[11px] max-w-[74px] truncate">
                {(currentUser.displayName || 'Athlete').split(' ')[0]}
              </span>
            </button>
          )}

          {/* Theme Switcher Button */}
          <button
            onClick={toggleTheme}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-[#181B20] dark:hover:bg-[#22262E] border border-slate-200/80 dark:border-[#2D333B] text-xs font-bold text-slate-700 dark:text-slate-200 transition-all active:scale-95 cursor-pointer shadow-xs"
            title={`Switch to ${isDark ? 'Vibrant Light Mode' : 'Neon Dark Mode'}`}
          >
            {isDark ? (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-[11px]">Light</span>
              </>
            ) : (
              <>
                <Moon className="w-3.5 h-3.5 text-indigo-600" />
                <span className="text-[11px]">Dark</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Main Screen Content */}
      <main className="flex-1 px-4 py-4 overflow-y-auto">
        {activeTab === 'home' && (
          <HomeDashboardTab
            workoutHistory={workoutHistory}
            records={records}
            weightHistory={weightHistory}
            onAddBodyWeight={handleAddBodyWeight}
            onNavigateToTab={setActiveTab}
            currentUser={currentUser}
            todayRoutine={routines.find((r) => r.dayOfWeek === new Date().getDay()) || routines[0]}
            todayDayName={['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][new Date().getDay()]}
            isRestDay={new Date().getDay() === 0}
          />
        )}

        {activeTab === 'workout' && (
          <WorkoutTab
            activeSession={activeSession}
            setActiveSession={setActiveSession}
            routines={routines}
            records={records}
            onSaveWorkout={handleSaveWorkout}
            onRecordPr={handleRecordPr}
            onOpenFormGuide={setSelectedGuideExercise}
          />
        )}

        {activeTab === 'history' && (
          <WorkoutHistoryTab workoutHistory={workoutHistory} />
        )}

        {activeTab === 'exercises' && (
          <ExerciseLibraryTab
            onOpenFormGuide={(ex) => {
              setSelectedGuideExercise(ex);
              logAnalyticsEvent('exercise_library_viewed', {
                surface: `Guide: ${ex?.name || 'Exercise'}`
              });
            }}
          />
        )}

        {activeTab === 'cardio' && (
          <CardioTab />
        )}

        {activeTab === 'routines' && (
          <RoutinesTab
            routines={routines}
            onUpdateRoutines={setRoutines}
            onStartRoutineNow={handleStartRoutineNow}
            onOpenFormGuide={setSelectedGuideExercise}
          />
        )}

        {activeTab === 'stats' && (
          <ProgressTab
            workoutHistory={workoutHistory}
            records={records}
            progressionData={progressionData}
            weightHistory={weightHistory}
            onAddBodyWeight={handleAddBodyWeight}
            isDark={isDark}
          />
        )}

        {activeTab === 'nutrition' && (
          <NutritionTab
            nutritionData={nutritionData}
            onUpdateNutrition={setNutritionData}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileTab
            key={currentUser?.uid || 'guest'}
            currentUser={currentUser}
            weightHistory={weightHistory}
            onAddBodyWeight={handleAddBodyWeight}
            onUserUpdated={setCurrentUser}
            onLogout={handleLogout}
            onOpenUpgradeAuth={handleOpenUpgradeAuth}
            onOpenAdminDashboard={navigateToAdmin}
            isDark={isDark}
            onToggleTheme={toggleTheme}
          />
        )}
      </main>

      {/* Floating AI Coach Assistant Drawer */}
      <FloatingAICoach />

      {/* Authentication Modal / Initial Launch Gate */}
      {showAuthModal && (
        <AuthModal
          onAuthSuccess={handleAuthSuccess}
          onClose={currentUser ? () => setShowAuthModal(false) : null}
          isUpgrade={isUpgradeAuth}
        />
      )}

      {/* Exercise Form Demonstration Modal */}
      {selectedGuideExercise && (
        <ExerciseFormModal
          exercise={selectedGuideExercise}
          onClose={() => setSelectedGuideExercise(null)}
        />
      )}

      {/* Fixed Bottom Navigation */}
      <BottomNav
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        activeWorkoutInProgress={Boolean(activeSession)}
      />
    </div>
  );
}
