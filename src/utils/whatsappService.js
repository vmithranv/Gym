import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { loadFromStorage, saveToStorage } from './storage';

export const SUPPORT_WHATSAPP_STORAGE_KEY = 'repkraft_support_whatsapp_number';
export const DEFAULT_SUPPORT_WHATSAPP = '919876543210';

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

let waDb = null;
if (isFirebaseReady) {
  try {
    const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];
    waDb = getFirestore(app);
  } catch (err) {
    console.warn('WhatsApp service Firestore init warning:', err);
  }
}

/** Strips non-digit characters so wa.me links receive clean international digits. */
export const sanitizeWhatsAppNumber = (raw) => {
  return String(raw || '').replace(/\D/g, '').slice(0, 18);
};

/** Returns the active support WhatsApp number (Admin override -> VITE_SUPPORT_WHATSAPP -> fallback). */
export const getSupportWhatsAppNumber = () => {
  const stored = sanitizeWhatsAppNumber(loadFromStorage(SUPPORT_WHATSAPP_STORAGE_KEY, ''));
  if (stored.length >= 7) return stored;

  const envNum = sanitizeWhatsAppNumber(import.meta.env.VITE_SUPPORT_WHATSAPP || '');
  if (envNum.length >= 7) return envNum;

  return DEFAULT_SUPPORT_WHATSAPP;
};

/** Fetches the latest Admin-configured support WhatsApp number from Firestore app_settings. */
export const fetchSupportWhatsAppFromFirestore = async () => {
  if (!isFirebaseReady || !waDb) return getSupportWhatsAppNumber();
  try {
    const snap = await getDoc(doc(waDb, 'app_settings', 'support_whatsapp'));
    if (snap.exists()) {
      const clean = sanitizeWhatsAppNumber(snap.data()?.whatsappNumber || '');
      if (clean.length >= 7) {
        saveToStorage(SUPPORT_WHATSAPP_STORAGE_KEY, clean);
        return clean;
      }
    }
  } catch (err) {
    console.warn('Could not fetch support WhatsApp setting:', err?.code || err?.message);
  }
  return getSupportWhatsAppNumber();
};

/** Saves a new support WhatsApp number to localStorage and Firestore app_settings (Admin only). */
export const saveSupportWhatsAppNumber = async (rawNumber, adminEmail = '') => {
  const clean = sanitizeWhatsAppNumber(rawNumber);
  if (clean.length < 7 || clean.length > 18) {
    return { ok: false, error: 'Enter a valid international WhatsApp number (7–18 digits, no + or spaces).' };
  }

  saveToStorage(SUPPORT_WHATSAPP_STORAGE_KEY, clean);

  if (isFirebaseReady && waDb) {
    try {
      await setDoc(doc(waDb, 'app_settings', 'support_whatsapp'), {
        whatsappNumber: clean,
        updatedAt: new Date().toISOString(),
        updatedBy: String(adminEmail || 'admin').slice(0, 120),
        updatedAtServer: serverTimestamp()
      });
      return { ok: true, whatsappNumber: clean, syncedToCloud: true };
    } catch (err) {
      console.warn('Could not save support WhatsApp to Firestore:', err?.code || err?.message);
      return { ok: true, whatsappNumber: clean, syncedToCloud: false };
    }
  }

  return { ok: true, whatsappNumber: clean, syncedToCloud: false };
};

/** Builds an official wa.me click-to-chat support link with a pre-filled greeting. */
export const buildWhatsAppSupportUrl = (userName = 'Athlete', customMessage = '') => {
  const number = getSupportWhatsAppNumber();
  const cleanName = (userName || 'Athlete').trim() || 'Athlete';
  const text =
    customMessage ||
    `Hi RepKraft Team! I'm ${cleanName} using the RepKraft app and need help with...`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
};

/** Builds an official wa.me share link for a completed workout summary. */
export const buildWhatsAppWorkoutShareUrl = ({
  workoutName = 'Workout',
  exerciseCount = 0,
  totalVolumeKg = 0,
  streakDays = 0
} = {}) => {
  const daysLabel = Number(streakDays) === 1 ? 'Day' : 'Days';
  const text = `💪 Just crushed ${workoutName} on RepKraft! Completed ${exerciseCount} exercises • Total Volume: ${Number(totalVolumeKg || 0).toLocaleString()} kg • Current Streak: ${streakDays} ${daysLabel} 🔥`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
};

/** Builds an official wa.me share link for Today's Exercise Details on Home / Workout screens. */
export const buildWhatsAppTodayExercisesShareUrl = ({
  dayName = 'Today',
  routineName = "Today's Workout",
  exercises = [],
  streakDays = 0,
  isRestDay = false
} = {}) => {
  if (isRestDay || !Array.isArray(exercises) || exercises.length === 0) {
    const text = `🧘 ${dayName} is Rest & Recovery Day on RepKraft! Focus: Hydration, walking & muscle repair • Current Streak: ${streakDays} ${Number(streakDays) === 1 ? 'Day' : 'Days'} 🔥`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }

  const lines = exercises.slice(0, 8).map((ex, idx) => {
    const sets = ex.targetSets || (Array.isArray(ex.sets) ? ex.sets.length : 2);
    const reps = ex.defaultReps || (Array.isArray(ex.sets) && ex.sets[0]?.reps) || 10;
    return `${idx + 1}. ${ex.name} (${sets}×${reps})`;
  });
  const extra = exercises.length > 8 ? `\n+${exercises.length - 8} more` : '';
  const daysLabel = Number(streakDays) === 1 ? 'Day' : 'Days';
  const text = `💪 ${dayName}'s RepKraft Workout — ${routineName}:\n${lines.join('\n')}${extra}\n🔥 Streak: ${streakDays} ${daysLabel}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
};

/** Builds an official wa.me share link for a single exercise from the Exercises Library. */
export const buildWhatsAppExerciseItemShareUrl = ({
  name = 'Exercise',
  body = '',
  equipment = '',
  videoUrl = ''
} = {}) => {
  const meta = [body, equipment].filter(Boolean).join(' • ');
  const videoLine = videoUrl ? `\n🎥 Form Tutorial: ${videoUrl}` : '';
  const text = `🏋️ Check out ${name}${meta ? ` (${meta})` : ''} on RepKraft!${videoLine}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
};

/** Builds an official wa.me share link for Cardio progress. */
export const buildWhatsAppCardioShareUrl = ({
  weeklyMinutes = 0,
  latestTitle = 'Cardio Session',
  latestMinutes = 0
} = {}) => {
  const text = `❤️ RepKraft Cardio Update: ${weeklyMinutes} mins this week! Latest: ${latestTitle} (${latestMinutes} min) 🏃‍♂️🔥`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
};
