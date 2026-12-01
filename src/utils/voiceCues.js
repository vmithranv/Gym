import { loadFromStorage, saveToStorage } from './storage';

const VOICE_CUES_KEY = 'repkraft_voice_cues_enabled';

export const getVoiceCuesEnabled = () => {
  return Boolean(loadFromStorage(VOICE_CUES_KEY, true));
};

export const setVoiceCuesEnabled = (enabled) => {
  saveToStorage(VOICE_CUES_KEY, Boolean(enabled));
};

export const speakVoiceCue = (text, enabled = true) => {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.02;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors in restricted or headless browsers
  }
};
